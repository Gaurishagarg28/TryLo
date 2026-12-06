"""FastAPI Routes for TryLo 1-Line Embeddable Beta Testing Widget."""

from datetime import datetime, timezone
import logging
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_token_from_request, require_role
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.application import APPLICATION_STATUS_ACCEPTED, CampaignApplication
from app.models.campaign import Campaign
from app.models.feedback import (
    FEEDBACK_STATUS_SUBMITTED,
    FEEDBACK_TYPE_BUG,
    FeedbackSubmission,
)
from app.models.startup import Startup
from app.models.user import User
from app.schemas.widget import (
    WidgetBugSubmitRequest,
    WidgetBugSubmitResponse,
    WidgetPublicConfigResponse,
    WidgetSnippetResponse,
    WidgetTaskItem,
)
from app.services.release_gate_service import generate_scoped_token, verify_scoped_token

logger = logging.getLogger("trylo.widget")

router = APIRouter(tags=["Embeddable Beta Widget"])


WIDGET_JS_TEMPLATE = r"""(function () {
  if (window.__tryloWidgetLoaded) return;
  window.__tryloWidgetLoaded = true;

  var scriptEl = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    for (var i = scripts.length - 1; i >= 0; i--) {
      if ((scripts[i].src || '').indexOf('trylo-widget.js') !== -1) return scripts[i];
    }
    return null;
  })();

  if (!scriptEl) return;
  var campaignId = scriptEl.getAttribute('data-campaign');
  var token = scriptEl.getAttribute('data-token');
  if (!campaignId || !token) return;

  var apiBase = '';
  try {
    apiBase = new URL(scriptEl.src).origin;
  } catch (e) {
    apiBase = window.location.origin;
  }

  var consoleBuffer = [];
  var networkBuffer = [];
  var breadcrumbs = [];

  function pushLimited(arr, val, maxLen) {
    arr.push(val);
    if (arr.length > maxLen) arr.shift();
  }

  var origConsoleError = console.error;
  console.error = function () {
    try {
      var msg = Array.prototype.slice.call(arguments).map(function (a) {
        return typeof a === 'string' ? a : JSON.stringify(a);
      }).join(' ');
      pushLimited(consoleBuffer, msg.slice(0, 240), 8);
    } catch (_) {}
    return origConsoleError.apply(console, arguments);
  };

  window.addEventListener('error', function (ev) {
    pushLimited(consoleBuffer, (ev.message || 'Uncaught window error').slice(0, 240), 8);
  });

  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason ? String(ev.reason) : 'Unhandled Promise Rejection';
    pushLimited(consoleBuffer, reason.slice(0, 240), 8);
  });

  if (window.fetch) {
    var origFetch = window.fetch;
    window.fetch = function () {
      var urlArg = arguments[0];
      var reqUrl = typeof urlArg === 'string' ? urlArg : (urlArg && urlArg.url) || 'unknown';
      return origFetch.apply(this, arguments).then(function (resp) {
        if (resp && resp.status >= 400 && reqUrl.indexOf('/api/widget/') === -1) {
          pushLimited(networkBuffer, { url: reqUrl.slice(0, 200), status: resp.status }, 6);
        }
        return resp;
      }).catch(function (err) {
        if (reqUrl.indexOf('/api/widget/') === -1) {
          pushLimited(networkBuffer, { url: reqUrl.slice(0, 200), status: 0, error: String(err) }, 6);
        }
        throw err;
      });
    };
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || (target.closest && target.closest('#trylo-widget-root'))) return;
    var label = (target.tagName || 'EL').toLowerCase();
    if (target.id) label += '#' + target.id;
    else if (target.className && typeof target.className === 'string') {
      var cls = target.className.trim().split(/\s+/)[0];
      if (cls) label += '.' + cls;
    }
    pushLimited(breadcrumbs, label + ' @ ' + window.location.pathname, 6);
  }, true);

  var root = document.createElement('div');
  root.id = 'trylo-widget-root';
  root.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483000;font-family:system-ui,-apple-system,sans-serif;';
  document.body.appendChild(root);

  var pill = document.createElement('button');
  pill.type = 'button';
  pill.textContent = 'TryLo Beta · Report Bug';
  pill.style.cssText = 'background:#087C80;color:#FFFFFF;border:1px solid #07545A;border-radius:9999px;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(16,42,53,0.18);';
  root.appendChild(pill);

  var drawer = document.createElement('div');
  drawer.style.cssText = 'display:none;position:fixed;bottom:72px;right:20px;width:360px;max-width:calc(100vw - 32px);background:#FFFFFF;border:1px solid #DCE7E3;border-radius:20px;box-shadow:0 20px 50px rgba(16,42,53,0.22);overflow:hidden;color:#102A35;';
  drawer.innerHTML = '' +
    '<div style="background:#102A35;color:#FFFFFF;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div><div style="font-size:13px;font-weight:800;">TryLo Beta Capture</div><div id="tl-w-sub" style="font-size:11px;color:#D7EFEB;">Loading campaign...</div></div>' +
      '<button id="tl-w-close" type="button" style="background:transparent;border:none;color:#FFFFFF;font-size:16px;cursor:pointer;">&times;</button>' +
    '</div>' +
    '<div style="padding:14px 16px;background:#F6F5ED;max-height:72vh;overflow:auto;">' +
      '<div id="tl-w-tasks" style="margin-bottom:12px;"></div>' +
      '<div style="background:#FFFFFF;border:1px solid #DCE7E3;border-radius:14px;padding:12px;">' +
        '<input id="tl-w-title" placeholder="Short bug summary..." style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #DCE7E3;border-radius:10px;font-size:12px;margin-bottom:8px;" />' +
        '<select id="tl-w-sev" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #DCE7E3;border-radius:10px;font-size:12px;margin-bottom:8px;background:#FFFFFF;">' +
          '<option value="high">High Severity</option>' +
          '<option value="critical">Critical Blocker</option>' +
          '<option value="medium">Medium</option>' +
          '<option value="low">Low</option>' +
        '</select>' +
        '<textarea id="tl-w-desc" rows="3" placeholder="What happened? Auto-captured console & network trace will be attached." style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #DCE7E3;border-radius:10px;font-size:12px;margin-bottom:8px;"></textarea>' +
        '<div id="tl-w-diag" style="font-size:11px;color:#52656B;margin-bottom:10px;"></div>' +
        '<button id="tl-w-send" type="button" style="width:100%;background:#087C80;color:#FFFFFF;border:none;border-radius:9999px;padding:9px 14px;font-size:12px;font-weight:700;cursor:pointer;">Submit Captured Bug to TryLo</button>' +
        '<div id="tl-w-msg" style="font-size:11px;margin-top:8px;font-weight:600;"></div>' +
      '</div>' +
    '</div>';
  root.appendChild(drawer);

  function refreshDiag() {
    var diagEl = document.getElementById('tl-w-diag');
    if (diagEl) {
      diagEl.textContent = 'Auto-capture: ' + consoleBuffer.length + ' console error(s), ' +
        networkBuffer.length + ' failed request(s), ' + window.innerWidth + 'x' + window.innerHeight + 'px';
    }
  }

  pill.onclick = function () {
    var isOpen = drawer.style.display === 'block';
    drawer.style.display = isOpen ? 'none' : 'block';
    refreshDiag();
  };
  document.getElementById('tl-w-close').onclick = function () {
    drawer.style.display = 'none';
  };

  fetch(apiBase + '/api/widget/campaigns/' + campaignId + '/config?token=' + encodeURIComponent(token))
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      var sub = document.getElementById('tl-w-sub');
      if (sub && cfg.campaign_title) sub.textContent = cfg.startup_name + ' · ' + cfg.campaign_title;
      var tasksBox = document.getElementById('tl-w-tasks');
      if (tasksBox && cfg.testing_tasks && cfg.testing_tasks.length) {
        var html = '<div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#07545A;margin-bottom:6px;">Beta Tasks</div>';
        cfg.testing_tasks.slice(0, 4).forEach(function (t, i) {
          html += '<div style="font-size:11px;padding:6px 8px;background:#FFFFFF;border:1px solid #DCE7E3;border-radius:8px;margin-bottom:4px;">' + (i + 1) + '. ' + t.title + '</div>';
        });
        tasksBox.innerHTML = html;
      }
    }).catch(function () {});

  document.getElementById('tl-w-send').onclick = function () {
    var titleEl = document.getElementById('tl-w-title');
    var descEl = document.getElementById('tl-w-desc');
    var sevEl = document.getElementById('tl-w-sev');
    var msgEl = document.getElementById('tl-w-msg');
    var title = (titleEl.value || '').trim();
    var desc = (descEl.value || '').trim();
    if (title.length < 3 || desc.length < 5) {
      msgEl.style.color = '#B91C1C';
      msgEl.textContent = 'Enter a short summary and description.';
      return;
    }
    msgEl.style.color = '#07545A';
    msgEl.textContent = 'Sending report with diagnostics...';

    fetch(apiBase + '/api/widget/campaigns/' + campaignId + '/submit?token=' + encodeURIComponent(token), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title,
        description: desc,
        severity: sevEl.value,
        route_url: window.location.href,
        clicked_selector: breadcrumbs[breadcrumbs.length - 1] || null,
        viewport: window.innerWidth + 'x' + window.innerHeight,
        user_agent: navigator.userAgent,
        console_errors: consoleBuffer.slice(),
        network_failures: networkBuffer.slice(),
        breadcrumbs: breadcrumbs.slice()
      })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function () {
      msgEl.style.color = '#0E7C57';
      msgEl.textContent = 'Captured & synced to TryLo dashboard.';
      titleEl.value = '';
      descEl.value = '';
    }).catch(function (err) {
      msgEl.style.color = '#B91C1C';
      msgEl.textContent = 'Failed to submit: ' + err.message;
    });
  };
})();
"""


def _resolve_optional_user(request: Request, db: Session) -> Optional[User]:
    token = get_token_from_request(request)
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        user_uuid = uuid.UUID(str(payload.get("sub")))
        return db.scalar(select(User).where(User.id == user_uuid, User.is_active == True))
    except Exception:
        return None


@router.get(
    "/api/widget/trylo-widget.js",
    status_code=status.HTTP_200_OK,
    summary="Serve self-contained 1-line embeddable TryLo Beta capture widget script",
)
def get_embeddable_widget_script() -> Response:
    return Response(
        content=WIDGET_JS_TEMPLATE,
        media_type="application/javascript; charset=utf-8",
        headers={
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*",
        },
    )


@router.get(
    "/api/founder/campaigns/{campaign_id}/widget-snippet",
    response_model=WidgetSnippetResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Get 1-line embeddable beta widget snippet for an owned campaign",
)
def get_founder_widget_snippet(
    campaign_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WidgetSnippetResponse:
    campaign = db.scalar(
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Campaign.id == campaign_id, Startup.owner_id == current_user.id)
    )
    if campaign is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    widget_token = generate_scoped_token("beta-widget", campaign.id)
    base_url = str(request.base_url).rstrip("/")
    script_url = f"{base_url}/api/widget/trylo-widget.js"
    script_tag = (
        f'<script src="{script_url}" data-campaign="{campaign.id}" '
        f'data-token="{widget_token}" defer></script>'
    )

    feedbacks = list(
        db.scalars(
            select(FeedbackSubmission).where(FeedbackSubmission.campaign_id == campaign.id)
        ).all()
    )
    widget_count = sum(
        1
        for fb in feedbacks
        if isinstance(fb.device_info, dict) and fb.device_info.get("capture_source") == "embeddable_widget"
    )

    return WidgetSnippetResponse(
        campaign_id=campaign.id,
        widget_token=widget_token,
        script_url=script_url,
        script_tag=script_tag,
        sandbox_path=f"/demo/widget-sandbox/{campaign.id}?token={widget_token}",
        widget_submissions_count=widget_count,
    )


@router.get(
    "/api/widget/campaigns/{campaign_id}/config",
    response_model=WidgetPublicConfigResponse,
    status_code=status.HTTP_200_OK,
    summary="Fetch widget task configuration using scoped widget token",
)
def get_widget_campaign_config(
    campaign_id: uuid.UUID,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> WidgetPublicConfigResponse:
    if not verify_scoped_token("beta-widget", campaign_id, token):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid widget token.")

    campaign = db.scalar(
        select(Campaign).options(joinedload(Campaign.startup)).where(Campaign.id == campaign_id)
    )
    if campaign is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    tasks = []
    for idx, t in enumerate(campaign.testing_tasks or [], start=1):
        if isinstance(t, dict):
            tasks.append(
                WidgetTaskItem(
                    id=str(t.get("id") or f"task-{idx}"),
                    title=str(t.get("title") or f"Task {idx}"),
                    description=t.get("description"),
                )
            )

    return WidgetPublicConfigResponse(
        campaign_id=campaign.id,
        campaign_title=campaign.title,
        startup_name=campaign.startup.name if campaign.startup else "TryLo Beta",
        testing_tasks=tasks,
    )


@router.post(
    "/api/widget/campaigns/{campaign_id}/submit",
    response_model=WidgetBugSubmitResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit an auto-captured bug report from the embeddable widget",
)
def submit_widget_bug_report(
    campaign_id: uuid.UUID,
    payload: WidgetBugSubmitRequest,
    request: Request,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> WidgetBugSubmitResponse:
    if not verify_scoped_token("beta-widget", campaign_id, token):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid widget token.")

    campaign = db.scalar(
        select(Campaign).options(joinedload(Campaign.startup)).where(Campaign.id == campaign_id)
    )
    if campaign is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    # Resolve tester user ID safely: email lookup -> active cookie user -> accepted tester -> startup owner
    reporter_user: Optional[User] = None
    if payload.tester_email:
        reporter_user = db.scalar(select(User).where(User.email == payload.tester_email.strip().lower()))
    if reporter_user is None:
        reporter_user = _resolve_optional_user(request, db)
    if reporter_user is None:
        accepted_app = db.scalar(
            select(CampaignApplication).where(
                CampaignApplication.campaign_id == campaign.id,
                CampaignApplication.status == APPLICATION_STATUS_ACCEPTED,
            )
        )
        if accepted_app:
            reporter_user = db.scalar(select(User).where(User.id == accepted_app.tester_id))
    if reporter_user is None and campaign.startup:
        reporter_user = db.scalar(select(User).where(User.id == campaign.startup.owner_id))

    if reporter_user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not resolve a reporter account for this campaign.",
        )

    # Synthesize crisp reproduction steps from captured breadcrumbs & errors
    repro_lines = []
    if payload.route_url:
        repro_lines.append(f"1. Open target URL: {payload.route_url}")
    if payload.clicked_selector:
        repro_lines.append(f"{len(repro_lines) + 1}. Interact with element: {payload.clicked_selector}")
    if payload.breadcrumbs:
        repro_lines.append(
            f"{len(repro_lines) + 1}. Action trail: {' -> '.join(payload.breadcrumbs[-4:])}"
        )
    if payload.network_failures:
        first_net = payload.network_failures[0]
        repro_lines.append(
            f"{len(repro_lines) + 1}. Observe HTTP {first_net.get('status', 'ERR')} on {first_net.get('url', 'API endpoint')}"
        )
    if payload.console_errors:
        repro_lines.append(
            f"{len(repro_lines) + 1}. Console error logged: {payload.console_errors[0][:140]}"
        )
    if not repro_lines:
        repro_lines.append("1. Trigger reported action inside embedded staging application.")

    actual_parts = [payload.description.strip()]
    if payload.console_errors:
        actual_parts.append(f"Console Error: {payload.console_errors[0][:160]}")
    if payload.network_failures:
        nf = payload.network_failures[0]
        actual_parts.append(f"Network Failure: HTTP {nf.get('status', 'ERR')} ({nf.get('url', '')})")

    device_info = {
        "capture_source": "embeddable_widget",
        "route_url": payload.route_url,
        "clicked_selector": payload.clicked_selector,
        "viewport": payload.viewport,
        "user_agent": payload.user_agent,
        "console_errors": payload.console_errors[:10],
        "network_failures": payload.network_failures[:10],
        "breadcrumbs": payload.breadcrumbs[:10],
        "captured_by_email": payload.tester_email or reporter_user.email,
    }

    now = datetime.now(timezone.utc)
    submission = FeedbackSubmission(
        campaign_id=campaign.id,
        tester_id=reporter_user.id,
        task_id=payload.task_id,
        feedback_type=FEEDBACK_TYPE_BUG,
        title=payload.title.strip(),
        description=payload.description.strip(),
        expected_behavior="Workflow completes without console errors or failed HTTP requests.",
        actual_behavior=" | ".join(actual_parts),
        reproduction_steps="\n".join(repro_lines),
        severity=payload.severity,
        status=FEEDBACK_STATUS_SUBMITTED,
        device_info=device_info,
        created_at=now,
        updated_at=now,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)

    logger.info(
        "Embeddable widget captured bug %s for campaign %s (severity=%s, console=%d, network=%d)",
        submission.id,
        campaign.id,
        submission.severity,
        len(payload.console_errors),
        len(payload.network_failures),
    )

    return WidgetBugSubmitResponse(
        feedback_id=submission.id,
        campaign_id=campaign.id,
        title=submission.title,
        severity=submission.severity or "high",
        status=submission.status,
        created_at=submission.created_at,
    )
