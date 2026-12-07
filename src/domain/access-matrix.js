// Tableau des droits : une ligne par compte, une case par appli. Module pur.
import { sortApps } from './catalog.js';

const key = (userId, appId) => `${userId}|${appId}`;

export function buildAccessMatrix(users, apps, grants) {
  const granted = new Map(grants.map((g) => [key(g.user_id, g.app_id), g.role ?? 'user']));
  const orderedApps = sortApps(apps).filter((a) => a.status !== 'archived');
  const orderedUsers = [...users].sort((a, b) => Number(b.is_admin) - Number(a.is_admin) || String(a.full_name ?? a.email).localeCompare(String(b.full_name ?? b.email), 'fr'));
  return {
    apps: orderedApps,
    rows: orderedUsers.map((user) => ({
      user,
      cells: orderedApps.map((app) => {
        const role = granted.get(key(user.id, app.id)) ?? null;
        return { app, granted: Boolean(user.is_admin || role), implicit: Boolean(user.is_admin), role };
      }),
    })),
  };
}
