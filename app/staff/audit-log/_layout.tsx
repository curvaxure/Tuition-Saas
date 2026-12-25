import { Stack } from 'expo-router';

// The audit log is the first screen; Recently deleted (canvas A-Deleted)
// opens on top. The shell's top bar is the header, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function StaffAuditLogLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
