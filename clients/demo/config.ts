import type { ClientConfig } from '../types';

// Demo client used for local development and staging.
export const config: ClientConfig = {
  id: 'demo',
  name: 'Demo Tuition',
  slug: 'demo-tuition',
  scheme: 'demotuition',
  iosBundleId: 'com.example.demotuition',
  androidPackage: 'com.example.demotuition',
  appDomain: 'tuition.test',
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
  store: { shortDescription: 'Timetable, attendance, notes and fees for Demo Tuition.' },
  features: {
    quizzes: true,
    doubtForum: true,
    enquiries: true,
    teacherPay: true,
    selfAbsence: true,
    offlineAttendance: true,
  },
};
