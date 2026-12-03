import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Video,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { getStudentInterviews } from '../../services/interviewService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const TIMEFRAME_TABS = [
  { key: 'all', label: 'All Interviews' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past & Closed' },
];

function getSafeExternalHref(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function renderModeBadgeIcon(mode) {
  if (mode === 'online') return <Video className="h-4 w-4 text-indigo-600" />;
  if (mode === 'phone') return <Phone className="h-4 w-4 text-amber-600" />;
  return <MapPin className="h-4 w-4 text-slate-600" />;
}

/**
 * Student Interview Schedule Page powered by live /api/student/interviews records.
 */
export default function InterviewSchedule() {
  const [timeframe, setTimeframe] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [interviews, setInterviews] = useState([]);
  const [totalInterviews, setTotalInterviews] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 10,
        timeframe,
      };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (modeFilter !== 'all') params.interviewMode = modeFilter;

      const data = await getStudentInterviews(params);
      setInterviews(data.interviews || []);
      setTotalInterviews(data.totalInterviews || 0);
      setTotalPages(data.totalPages || 0);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your interview schedule.'));
    } finally {
      setLoading(false);
    }
  }, [modeFilter, page, statusFilter, timeframe]);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  const handleTimeframeChange = (nextTimeframe) => {
    setPage(1);
    setTimeframe(nextTimeframe);
  };

  const handleResetFilters = () => {
    setPage(1);
    setTimeframe('all');
    setStatusFilter('all');
    setModeFilter('all');
  };

  const hasFilters = timeframe !== 'all' || statusFilter !== 'all' || modeFilter !== 'all';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview Schedule"
        description="Track your upcoming and completed placement interviews, modes, and joining details."
        actions={
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadInterviews}>
            Refresh
          </Button>
        }
      />

      {/* Filter Tabs & Selectors */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            {TIMEFRAME_TABS.map((tab) => {
              const active = timeframe === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTimeframeChange(tab.key)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[360px]">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Select
              aria-label="Filter by mode"
              value={modeFilter}
              onChange={(e) => {
                setPage(1);
                setModeFilter(e.target.value);
              }}
              options={[
                { value: 'all', label: 'All Modes' },
                { value: 'online', label: 'Online' },
                { value: 'offline', label: 'Offline' },
                { value: 'phone', label: 'Phone' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={loadInterviews}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-14 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Loading your interviews...
          </CardContent>
        </Card>
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={hasFilters ? 'No matching interviews found' : 'No interviews scheduled yet'}
          description={
            hasFilters
              ? 'Try switching tabs or resetting your interview filters.'
              : 'When the placement team schedules an interview for one of your applications, it will appear here.'
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          {interviews.map((item) => {
            const externalHref = getSafeExternalHref(item.meetingLink);

            return (
              <Card key={item._id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <CalendarClock className="h-5 w-5" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {item.job?.title || 'Interview Round'}
                        </h3>
                        <Badge variant={getStatusVariant(item.status)}>
                          {formatDomainLabel(item.status)}
                        </Badge>
                        <Badge variant={getStatusVariant(item.interviewMode)}>
                          {formatDomainLabel(item.interviewMode)}
                        </Badge>
                      </div>

                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-700">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.job?.company || 'Recruiting Company'}</span>
                        {item.job?.location && (
                          <span className="text-slate-400">· {item.job.location}</span>
                        )}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="h-3.5 w-3.5 text-indigo-500" />
                          {formatIstDate(item.interviewDate)} · {item.interviewTime}
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          {renderModeBadgeIcon(item.interviewMode)}
                          {item.interviewMode === 'online'
                            ? item.meetingLink || item.venue || 'Online Meeting'
                            : item.venue || item.meetingLink || 'Venue details pending'}
                        </span>
                      </div>

                      {item.notes && (
                        <p className="pt-1 text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">Note:</span> {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {externalHref && item.status === 'scheduled' && (
                      <a
                        href={externalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
                      >
                        Join Interview
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {item.application?.status && (
                      <span className="text-xs text-slate-500">
                        Application:{' '}
                        <strong className="font-medium text-slate-700">
                          {formatDomainLabel(item.application.status)}
                        </strong>
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={totalInterviews}
        onPageChange={setPage}
      />
    </div>
  );
}
