'use client';

import { AppShell, Container, Group, MantineProvider, NavLink, Text } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

const PAGES = [
  { href: '/employees', label: 'Employees' },
  { href: '/insights', label: 'Salary insights' },
];

export function Shell({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  const pathname = usePathname();
  return (
    <QueryClientProvider client={client}>
      <MantineProvider>
        <Notifications position="bottom-left" />
        <AppShell header={{ height: 56 }} padding="lg">
          <AppShell.Header>
            <Container size="xl" h="100%">
              <Group h="100%" gap="xl" wrap="nowrap">
                <Text fw={700}>Salary Manager</Text>
                <Group gap="xs" wrap="nowrap">
                  {PAGES.map(({ href, label }) => (
                    <NavLink
                      key={href}
                      component={Link}
                      href={href}
                      label={label}
                      active={pathname.startsWith(href)}
                      style={{ borderRadius: 6, whiteSpace: 'nowrap' }}
                    />
                  ))}
                </Group>
              </Group>
            </Container>
          </AppShell.Header>
          <AppShell.Main>
            <Container size="xl">{children}</Container>
          </AppShell.Main>
        </AppShell>
      </MantineProvider>
    </QueryClientProvider>
  );
}
