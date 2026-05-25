import { Suspense } from 'react';
import LoginRolePage from './LoginRolePage';

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginRolePage />
    </Suspense>
  );
}
