interface MailLinkProps {
  readonly user: string;
  readonly domain?: string;
}

export function MailLink({ user, domain = 'oriz.in' }: MailLinkProps) {
  const email = `${user}@${domain}`;
  return (
    <a
      href={`mailto:${email}`}
      className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
    >
      {email}
    </a>
  );
}
