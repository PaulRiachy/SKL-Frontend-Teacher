// Status of a report card → StatusBadge tone and i18n key (prototype `rcStatusTag`: draft warn, comment muted,
// submitted accent, approved ok; the accent tone has no StatusBadge twin, so it uses `info`).
import type { StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import type { ReportCardStatus } from '@skl/shared/api/types/reportCards';

export const STATUS_TONE: Record<ReportCardStatus, StatusTone> = {
  draft: 'warning',
  commented: 'neutral',
  submitted: 'info',
  approved: 'success',
};

export const statusKey = (s: ReportCardStatus) =>
  ({
    draft: 'reportCardsTeacher.statusDraft',
    commented: 'reportCardsTeacher.statusCommented',
    submitted: 'reportCardsTeacher.statusSubmitted',
    approved: 'reportCardsTeacher.statusApproved',
  })[s];
