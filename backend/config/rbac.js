/**
 * RBAC - Role-Based Access Control
 * Defines default system permissions per module
 */

const PERMISSIONS = {
  // Dashboard
  'dashboard.view': 'Widok dashboardu',

  // Chat
  'chat.view': 'Widok czatu',
  'chat.write': 'Pisanie wiadomości',
  'chat.delete_own': 'Usuwanie własnych wiadomości',
  'chat.delete_any': 'Usuwanie dowolnych wiadomości',
  'chat.manage_channels': 'Zarządzanie kanałami',
  'chat.pin': 'Przypinanie wiadomości',

  // Tasks
  'tasks.view': 'Widok zadań',
  'tasks.create': 'Tworzenie zadań',
  'tasks.edit_own': 'Edycja własnych zadań',
  'tasks.edit_any': 'Edycja dowolnych zadań',
  'tasks.delete': 'Usuwanie zadań',
  'tasks.assign': 'Przypisywanie zadań',

  // Calendar
  'calendar.view': 'Widok kalendarza',
  'calendar.create': 'Tworzenie wydarzeń',
  'calendar.edit': 'Edycja wydarzeń',
  'calendar.delete': 'Usuwanie wydarzeń',

  // Documents
  'documents.view': 'Widok dokumentów',
  'documents.upload': 'Przesyłanie plików',
  'documents.edit': 'Edycja dokumentów',
  'documents.delete': 'Usuwanie dokumentów',
  'documents.share': 'Udostępnianie plików',

  // Resolutions
  'resolutions.view': 'Widok uchwał',
  'resolutions.create': 'Tworzenie uchwał',
  'resolutions.edit': 'Edycja uchwał',
  'resolutions.publish': 'Publikowanie uchwał',
  'resolutions.delete': 'Usuwanie uchwał',

  // Votes
  'votes.view': 'Widok głosowań',
  'votes.vote': 'Oddawanie głosu',
  'votes.create': 'Tworzenie głosowań',
  'votes.close': 'Zamykanie głosowań',

  // Commissions
  'commissions.view': 'Widok komisji',
  'commissions.manage': 'Zarządzanie komisjami',

  // Members
  'members.view': 'Widok radnych',
  'members.manage': 'Zarządzanie radnymi',

  // Notes
  'notes.view': 'Widok notatek',
  'notes.create': 'Tworzenie notatek',
  'notes.edit': 'Edycja notatek',
  'notes.delete': 'Usuwanie notatek',

  // Analytics
  'analytics.view': 'Widok analityki',

  // Admin
  'admin.access': 'Dostęp do panelu admina',
  'admin.users': 'Zarządzanie użytkownikami',
  'admin.roles': 'Zarządzanie rolami',
  'admin.logs': 'Widok logów',
  'admin.export': 'Eksport danych',
};

// Default permissions per built-in role
const DEFAULT_ROLE_PERMISSIONS = {
  admin: Object.keys(PERMISSIONS), // all permissions

  przewodniczacy: [
    'dashboard.view','chat.view','chat.write','chat.delete_own','chat.pin',
    'tasks.view','tasks.create','tasks.edit_any','tasks.delete','tasks.assign',
    'calendar.view','calendar.create','calendar.edit','calendar.delete',
    'documents.view','documents.upload','documents.edit','documents.delete','documents.share',
    'resolutions.view','resolutions.create','resolutions.edit','resolutions.publish','resolutions.delete',
    'votes.view','votes.vote','votes.create','votes.close',
    'commissions.view','commissions.manage',
    'members.view','members.manage',
    'notes.view','notes.create','notes.edit','notes.delete',
    'analytics.view',
  ],

  wiceprzewodniczacy: [
    'dashboard.view','chat.view','chat.write','chat.delete_own','chat.pin',
    'tasks.view','tasks.create','tasks.edit_any','tasks.assign',
    'calendar.view','calendar.create','calendar.edit',
    'documents.view','documents.upload','documents.edit','documents.share',
    'resolutions.view','resolutions.create','resolutions.edit','resolutions.publish',
    'votes.view','votes.vote','votes.create','votes.close',
    'commissions.view','members.view',
    'notes.view','notes.create','notes.edit',
    'analytics.view',
  ],

  sekretarz: [
    'dashboard.view','chat.view','chat.write','chat.delete_own',
    'tasks.view','tasks.create','tasks.edit_any','tasks.assign',
    'calendar.view','calendar.create','calendar.edit',
    'documents.view','documents.upload','documents.edit','documents.share',
    'resolutions.view','resolutions.create','resolutions.edit',
    'votes.view','votes.vote',
    'commissions.view','members.view',
    'notes.view','notes.create','notes.edit',
    'analytics.view',
  ],

  prezydium: [
    'dashboard.view','chat.view','chat.write','chat.delete_own',
    'tasks.view','tasks.create','tasks.edit_own','tasks.assign',
    'calendar.view','calendar.create',
    'documents.view','documents.upload','documents.share',
    'resolutions.view','resolutions.create','resolutions.edit',
    'votes.view','votes.vote','votes.create',
    'commissions.view','members.view',
    'notes.view','notes.create','notes.edit',
    'analytics.view',
  ],

  radny: [
    'dashboard.view','chat.view','chat.write','chat.delete_own',
    'tasks.view','tasks.create','tasks.edit_own',
    'calendar.view','calendar.create',
    'documents.view','documents.upload',
    'resolutions.view',
    'votes.view','votes.vote',
    'commissions.view','members.view',
    'notes.view','notes.create','notes.edit_own',
  ],

  przewodniczacy_komisji: [
    'dashboard.view','chat.view','chat.write','chat.delete_own',
    'tasks.view','tasks.create','tasks.edit_any','tasks.assign',
    'calendar.view','calendar.create','calendar.edit',
    'documents.view','documents.upload','documents.share',
    'resolutions.view',
    'votes.view','votes.vote',
    'commissions.view','members.view',
    'notes.view','notes.create','notes.edit',
  ],

  czlonek_komisji: [
    'dashboard.view','chat.view','chat.write','chat.delete_own',
    'tasks.view','tasks.create','tasks.edit_own',
    'calendar.view',
    'documents.view','documents.upload',
    'resolutions.view',
    'votes.view','votes.vote',
    'commissions.view','members.view',
    'notes.view','notes.create',
  ],

  gosc: [
    'dashboard.view','chat.view',
    'calendar.view',
    'documents.view',
    'resolutions.view',
    'votes.view',
    'commissions.view','members.view',
    'notes.view',
  ],
};

const hasPermission = (userPermissions, permission) => {
  if (!userPermissions) return false;
  return userPermissions.includes(permission);
};

module.exports = { PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, hasPermission };
