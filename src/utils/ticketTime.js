/**
 * Formats a ticket's start date/time, end date/time, and total duration
 * for display in ticket log tables.
 */
export const formatTicketTimeline = (ticket, meta = {}) => {
  const startDate =
    ticket?.receivedDate ||
    ticket?.createdDate ||
    (ticket?.createdAt ? String(ticket.createdAt).split('T')[0] : '');
  const startTime = ticket?.receivedTime || meta?.receivedTime || '--:--';

  const endTime = ticket?.endTime || ticket?.completedTime || meta?.endTime || '';
  const endDate =
    ticket?.completedDate ||
    (endTime ? (ticket?.operationDate || startDate) : '');

  const startDisplay = startDate ? `${startDate} ${startTime}` : startTime;
  const endDisplay = endDate
    ? `${endDate} ${endTime || '--:--'}`
    : (endTime || '--:--');

  const totalDisplay = ticket?.totalTime || meta?.totalTime || '0h 0m';

  return {
    startDate,
    startTime,
    endDate,
    endTime: endTime || '--:--',
    startDisplay,
    endDisplay,
    totalDisplay,
  };
};
