export function registerHbsHelpers(hbs) {
  hbs.registerHelper('eq', (a, b) => String(a ?? '') === String(b ?? ''));
  hbs.registerHelper('neq', (a, b) => String(a ?? '') !== String(b ?? ''));
  hbs.registerHelper('gt', (a, b) => Number(a) > Number(b));
  hbs.registerHelper('lt', (a, b) => Number(a) < Number(b));
  hbs.registerHelper('add', (a, b) => Number(a) + Number(b));
  hbs.registerHelper('sub', (a, b) => Number(a) - Number(b));
  hbs.registerHelper('and', (...args) => args.slice(0, -1).every(Boolean));
  hbs.registerHelper('or', (...args) => args.slice(0, -1).some(Boolean));

  hbs.registerHelper('formatCurrency', (amount) => {
    const val = Number(amount || 0);
    return `RD$ ${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  });

  hbs.registerHelper('formatDateTime', (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return String(isoString);
    return new Intl.DateTimeFormat('es-DO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  });

  hbs.registerHelper('statusLabel', (status) => {
    switch (status) {
      case 'Pending':
        return 'Pendiente';
      case 'InProgress':
        return 'En proceso';
      case 'Completed':
        return 'Completado';
      default:
        return String(status || '');
    }
  });

  hbs.registerHelper('statusClass', (status) => {
    switch (status) {
      case 'Pending':
        return 'status-text-pending';
      case 'InProgress':
        return 'status-text-inprogress';
      case 'Completed':
        return 'status-text-completed';
      default:
        return 'text-secondary';
    }
  });

  hbs.registerHelper('safeImgUrl', (url) => {
    const s = String(url || '').trim();
    if (!s) return '';
    if (s.startsWith('/assets/') || s.startsWith('/uploads/') || s.startsWith('https://') || s.startsWith('http://')) {
      return s;
    }
    return '';
  });

  hbs.registerHelper('startsWithPath', (currentPath, prefix) => {
    return String(currentPath || '').startsWith(String(prefix || ''));
  });
}
