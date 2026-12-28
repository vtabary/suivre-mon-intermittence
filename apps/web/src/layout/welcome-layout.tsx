import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { legalNoticePath, legalNoticeTitle } from '@/lib/legal-notice';

interface WelcomeLayoutProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/** Frame of the screens displayed without a session. */
export function WelcomeLayout({ title, description, children }: WelcomeLayoutProps) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-6 px-4 py-8">
      <title>{`${title} · Suivre mon intermittence`}</title>
      <p className="flex items-center justify-center gap-3 leading-tight font-bold tracking-tight">
        <Logo className="h-10 shrink-0" />
        <span>
          <span className="font-normal">Suivre mon</span>
          <br />
          intermittence
        </span>
      </p>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">{title}</h1>
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="grid">{children}</CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        <Link to={legalNoticePath} className="underline underline-offset-4 hover:text-foreground">
          {legalNoticeTitle}
        </Link>
      </p>
    </main>
  );
}
