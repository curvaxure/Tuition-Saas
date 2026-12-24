import type { ClientConfig } from '../types';

// Copy this folder to clients/<client-id>/ and fill every value. See README.md.
export const config: ClientConfig = {
  id: 'CHANGE-ME',
  name: 'CHANGE ME',
  slug: 'change-me',
  scheme: 'changeme',
  iosBundleId: 'com.example.changeme',
  androidPackage: 'com.example.changeme',
  // Client's web domain; sign-in uses {username}@login.{appDomain}.
  appDomain: 'changeme.in',
  accent: {
    light: {
      primary: '#FFDA08',
      primaryStrong: '#F0CB00',
      primarySoft: '#FFF8D6',
      primaryText: '#806A00',
      onAccent: '#1C1A17',
    },
    dark: {
      primary: '#FFDA08',
      primaryStrong: '#FFE680',
      primarySoft: '#3A3410',
      primaryText: '#FFE45C',
      onAccent: '#1C1A17',
    },
  },
  support: { email: 'support@example.com', phone: '+91 00000 00000' },
  store: { shortDescription: 'Timetable, attendance, notes and fees for CHANGE ME.' },
  features: {
    quizzes: false,
    doubtForum: false,
    enquiries: false,
    teacherPay: false,
    selfAbsence: true,
    offlineAttendance: true,
  },
};
