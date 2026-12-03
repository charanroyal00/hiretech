import React from 'react';
import { Building2, Calendar, GraduationCap, IndianRupee, MapPin, Users } from 'lucide-react';
import { Card, CardContent, CardHeader } from '../ui/Card';
import Badge from '../ui/Badge';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

/**
 * Shared detailed view of a job posting reused by Admin and Student detail pages.
 */
export default function JobDetailsCard({ job, footer = null }) {
  if (!job) return null;

  const departments =
    job.eligibleDepartments && job.eligibleDepartments.length > 0
      ? job.eligibleDepartments.join(', ')
      : 'All Departments';

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600">
            <Building2 className="h-4 w-4" />
            <span>{job.company}</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900">{job.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {job.location}
            </span>
            <span>•</span>
            <span>{formatDomainLabel(job.workMode)}</span>
            <span>•</span>
            <span>{formatDomainLabel(job.jobType)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={getStatusVariant(job.status)}>{formatDomainLabel(job.status)}</Badge>
          {job.hasApplied && (
            <Badge variant={getStatusVariant(job.applicationStatus || 'applied')}>
              Applied ({formatDomainLabel(job.applicationStatus || 'applied')})
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Key Metrics */}
        <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <IndianRupee className="mt-0.5 h-4 w-4 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Salary / Stipend</p>
              <p className="text-sm font-semibold text-slate-900">{job.salary}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Users className="mt-0.5 h-4 w-4 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Openings</p>
              <p className="text-sm font-semibold text-slate-900">{job.openings}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <GraduationCap className="mt-0.5 h-4 w-4 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Batch &amp; Min CGPA</p>
              <p className="text-sm font-semibold text-slate-900">
                {job.graduationYear} • {Number(job.minimumCGPA ?? 0).toFixed(2)} CGPA
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Deadline (11:59 PM IST)</p>
              <p className="text-sm font-semibold text-slate-900">
                {formatIstDate(job.applicationDeadline)}
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Role Description</h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {job.description}
          </p>
        </div>

        {/* Eligibility & Skills */}
        <div className="grid gap-6 border-t border-slate-100 pt-5 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Eligibility Criteria</h3>
            <dl className="mt-3 space-y-2 text-xs text-slate-600">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Eligible Branches</dt>
                <dd className="font-medium text-slate-900 text-right">{departments}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Minimum CGPA</dt>
                <dd className="font-medium text-slate-900">
                  {Number(job.minimumCGPA ?? 0).toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Maximum Backlogs</dt>
                <dd className="font-medium text-slate-900">{job.maximumBacklogs}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Graduating Batch</dt>
                <dd className="font-medium text-slate-900">{job.graduationYear}</dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Required Skills</h3>
            {job.requiredSkills && job.requiredSkills.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {job.requiredSkills.map((skill) => (
                  <Badge key={skill} variant="indigo">
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">No specific skill tags listed.</p>
            )}
          </div>
        </div>

        {footer && <div className="border-t border-slate-100 pt-5">{footer}</div>}
      </CardContent>
    </Card>
  );
}

