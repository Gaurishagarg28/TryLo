import React from 'react';
import {
  Server,
  Database,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { useApiHealth, useDbHealth } from '../api/health';
import { API_BASE_URL } from '../api/client';

export const ConnectionStatus: React.FC = () => {
  const apiQuery = useApiHealth();
  const dbQuery = useDbHealth();

  const handleRefresh = () => {
    apiQuery.refetch();
    dbQuery.refetch();
  };

  const isRefreshing = apiQuery.isFetching || dbQuery.isFetching;

  return (
    <div className="w-full max-w-4xl mx-auto rounded-2xl bg-white border border-[#DCE7E3] p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE7E3]">
        <div>
          <div className="flex items-center space-x-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0E7C57] animate-pulse"></span>
            <h2 className="text-lg font-semibold text-[#102A35] tracking-tight">
              Backend &amp; Database Health Diagnostics
            </h2>
          </div>
          <p className="text-xs text-[#52656B] mt-1">
            Targeting API Base URL:{' '}
            <code className="text-[#07545A] bg-[#EBF7F5] border border-[#BCE1DA] px-1.5 py-0.5 rounded font-mono">
              {API_BASE_URL}
            </code>
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center justify-center space-x-2 text-xs font-medium px-4 py-2 rounded-lg bg-[#07545A] hover:bg-[#087C80] disabled:opacity-50 text-white transition-all shadow-xs active:scale-95 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Checking...' : 'Refresh Status'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        {/* Backend API Service Card */}
        <div className="rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-lg bg-[#D7EFEB] border border-[#BCE1DA] text-[#07545A]">
                  <Server className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#102A35]">
                    FastAPI Process
                  </h3>
                  <p className="text-xs text-[#52656B]">GET /api/health</p>
                </div>
              </div>

              {/* Status Badge */}
              {apiQuery.isLoading ? (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#EFEFE5] text-[#52656B] border border-[#DCE7E3]">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  <span>Checking...</span>
                </span>
              ) : apiQuery.isSuccess ? (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#E6F7F0] text-[#0E7C57] border border-[#B6EDD5]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Operational</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]">
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Offline</span>
                </span>
              )}
            </div>

            <div className="text-xs space-y-2 text-[#52656B]">
              {apiQuery.isLoading && (
                <p className="text-[#7E939B] italic">Verifying API response...</p>
              )}

              {apiQuery.isSuccess && (
                <div className="space-y-1 bg-white rounded-lg p-3 border border-[#DCE7E3]">
                  <div className="flex justify-between">
                    <span>Application:</span>
                    <span className="text-[#102A35] font-medium">
                      {apiQuery.data.app}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Environment:</span>
                    <span className="text-[#07545A] font-mono">
                      {apiQuery.data.environment}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Timestamp:</span>
                    <span className="text-[#102A35] font-mono text-[11px]">
                      {new Date(apiQuery.data.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              )}

              {apiQuery.isError && (
                <div className="bg-[#FEE2E2] border border-[#FECACA] rounded-lg p-3 text-[#B91C1C] text-xs space-y-1.5">
                  <p className="font-medium text-[#B91C1C]">
                    Cannot connect to backend server
                  </p>
                  <p className="text-[11px] text-[#B91C1C]">
                    {apiQuery.error.message}
                  </p>
                  <p className="text-[11px] text-[#52656B] pt-1">
                    Start the backend in PowerShell:
                    <br />
                    <code className="text-[#D7EFEB] font-mono bg-[#102A35] px-1.5 py-0.5 rounded inline-block mt-1">
                      .\.venv\Scripts\uvicorn.exe app.main:app --reload
                    </code>
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#DCE7E3] flex justify-between items-center text-[11px] text-[#52656B]">
            <span>FastAPI v0.115+</span>
            <a
              href={`${API_BASE_URL}/api/health`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#07545A] hover:text-[#087C80] flex items-center space-x-1 transition-colors"
            >
              <span>Raw JSON</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>

        {/* Supabase Database Connection Card */}
        <div className="rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-lg bg-[#D7EFEB] border border-[#BCE1DA] text-[#07545A]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#102A35]">
                    Supabase PostgreSQL
                  </h3>
                  <p className="text-xs text-[#52656B]">GET /api/health/db</p>
                </div>
              </div>

              {/* Status Badge */}
              {dbQuery.isLoading ? (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#EFEFE5] text-[#52656B] border border-[#DCE7E3]">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  <span>Testing...</span>
                </span>
              ) : dbQuery.isSuccess && dbQuery.data.status === 'ok' ? (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#E6F7F0] text-[#0E7C57] border border-[#B6EDD5]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Connected</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FEF3C7] text-[#9A4200] border border-[#FDE68A]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Not Connected</span>
                </span>
              )}
            </div>

            <div className="text-xs space-y-2 text-[#52656B]">
              {dbQuery.isLoading && (
                <p className="text-[#7E939B] italic">
                  Executing test query via SQLAlchemy...
                </p>
              )}

              {dbQuery.isSuccess && dbQuery.data.status === 'ok' && (
                <div className="space-y-1 bg-white rounded-lg p-3 border border-[#DCE7E3]">
                  <div className="flex justify-between">
                    <span>Database State:</span>
                    <span className="text-[#0E7C57] font-semibold">Active</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Query Latency (SELECT 1):</span>
                    <span className="text-[#07545A] font-mono flex items-center space-x-1">
                      <Clock className="h-3 w-3" />
                      <span>{dbQuery.data.latency_ms ?? 0} ms</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Driver:</span>
                    <span className="text-[#102A35] font-mono">SQLAlchemy 2.x + Psycopg 3</span>
                  </div>
                </div>
              )}

              {(!dbQuery.isSuccess || dbQuery.data?.status !== 'ok') && !dbQuery.isLoading && (
                <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-lg p-3 text-[#9A4200] text-xs space-y-1.5">
                  <p className="font-semibold text-[#9A4200]">
                    Configuration Required
                  </p>
                  <p className="text-[11px] text-[#9A4200] leading-relaxed">
                    {dbQuery.error?.message ||
                      dbQuery.data?.error ||
                      'DATABASE_URL is not configured in backend/.env.'}
                  </p>
                  <p className="text-[11px] text-[#52656B] pt-1">
                    Add your Supabase PostgreSQL connection URI to{' '}
                    <code className="text-[#D7EFEB] font-mono bg-[#102A35] px-1.5 py-0.5 rounded">
                      backend/.env
                    </code>
                    , then click <strong>Refresh Status</strong> above.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#DCE7E3] flex justify-between items-center text-[11px] text-[#52656B]">
            <span>Psycopg 3 Driver</span>
            <a
              href={`${API_BASE_URL}/api/health/db`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#07545A] hover:text-[#087C80] flex items-center space-x-1 transition-colors"
            >
              <span>Raw JSON</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
