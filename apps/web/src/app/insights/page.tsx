'use client';

import { BarChart } from '@mantine/charts';
import { Alert, Group, Loader, Paper, Select, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { formatMoney, formatNumber, request } from '@/lib/api';
import type { CountryStats, JobTitleStats, PayGap } from '@/lib/insights';

export default function InsightsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState<string | null>(null);

  const countries = useQuery({
    queryKey: ['insights', 'countries'],
    queryFn: () => request<{ items: CountryStats[] }>('/insights/countries'),
  });
  const gaps = useQuery({
    queryKey: ['insights', 'pay-gaps'],
    queryFn: () => request<{ items: PayGap[] }>('/insights/pay-gaps'),
  });
  const items = countries.data?.items ?? [];
  const country = items.find((item) => item.code === selected) ?? items[0];
  const titles = useQuery({
    queryKey: ['insights', 'job-titles', country?.code],
    queryFn: () => request<{ items: JobTitleStats[] }>(`/insights/countries/${country!.code}/job-titles`),
    enabled: !!country,
  });

  const error = countries.error ?? titles.error ?? gaps.error;
  if (error) return <Alert color="red">{error.message}</Alert>;
  if (!countries.data) return <Loader />;
  if (!country) return <Text>Add employees to see salary insights.</Text>;

  const money = (amount: number) => formatMoney(amount, country.currency);
  const title = titles.data?.items.find((item) => item.jobTitle === jobTitle);

  return (
    <Stack gap="xl">
      <Group justify="space-between">
        <Title order={2}>Salary insights</Title>
        <Select
          aria-label="Country"
          searchable
          allowDeselect={false}
          data={items.map(({ code, name }) => ({ value: code, label: name }))}
          value={country.code}
          onChange={setSelected}
        />
      </Group>

      <SimpleGrid cols={{ base: 2, md: 5 }}>
        <Tile label="Employees" value={formatNumber(country.headcount)} />
        <Tile label="Minimum salary" value={money(country.min)} />
        <Tile label="Average salary" value={money(country.average)} />
        <Tile label="Median salary" value={money(country.median)} />
        <Tile label="Maximum salary" value={money(country.max)} />
      </SimpleGrid>

      <Paper withBorder p="md">
        <Title order={4} mb="sm">Average salary by job title in {country.name}</Title>
        <Select
          label="Job title"
          placeholder="Choose a job title"
          searchable
          clearable
          maw={320}
          data={titles.data?.items.map((item) => item.jobTitle).sort()}
          value={jobTitle}
          onChange={setJobTitle}
        />
        {title && (
          <Text my="md">
            The average salary for a {title.jobTitle} in {country.name} is <b>{money(title.average)}</b>, across{' '}
            {formatNumber(title.headcount)} employees ({money(title.min)} to {money(title.max)}).
          </Text>
        )}
        <BarChart
          mt="md"
          h={360}
          orientation="vertical"
          data={(titles.data?.items ?? []).map((item) => ({ name: item.jobTitle, 'Average salary': item.average }))}
          dataKey="name"
          series={[{ name: 'Average salary', color: 'blue.6' }]}
          valueFormatter={money}
          gridAxis="y"
          tickLine="none"
          yAxisProps={{ width: 170 }}
          barProps={{ radius: [0, 4, 4, 0], maxBarSize: 20 }}
        />
      </Paper>

      <Paper withBorder p="md">
        <Title order={4}>All countries</Title>
        <Table.ScrollContainer minWidth={800}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Country</Table.Th>
                <Table.Th ta="right">Employees</Table.Th>
                <Table.Th ta="right">Minimum</Table.Th>
                <Table.Th ta="right">Average</Table.Th>
                <Table.Th ta="right">Maximum</Table.Th>
                <Table.Th ta="right">Total payroll (about, in USD)</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((item) => (
                <Table.Tr key={item.code}>
                  <Table.Td>{item.name}</Table.Td>
                  <Table.Td ta="right">{formatNumber(item.headcount)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(item.min, item.currency)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(item.average, item.currency)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(item.max, item.currency)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(item.payrollUsd, 'USD')}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>

      <Paper withBorder p="md">
        <Title order={4}>Largest pay gaps</Title>
        <Text size="sm" c="dimmed">
          Furthest from the median for the same job title in the same country. Groups of fewer than 5 people are left out.
        </Text>
        <Table.ScrollContainer minWidth={800}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Employee</Table.Th>
                <Table.Th>Job title</Table.Th>
                <Table.Th>Country</Table.Th>
                <Table.Th ta="right">Salary</Table.Th>
                <Table.Th ta="right">Median of peers</Table.Th>
                <Table.Th ta="right">Difference</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {gaps.data?.items.map((gap) => (
                <Table.Tr key={gap.id}>
                  <Table.Td>{gap.fullName}</Table.Td>
                  <Table.Td>{gap.jobTitle}</Table.Td>
                  <Table.Td>{gap.countryName}</Table.Td>
                  <Table.Td ta="right">{formatMoney(gap.salary, gap.currency)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(gap.peerMedian, gap.currency)}</Table.Td>
                  <Table.Td ta="right">{Math.abs(gap.gapPercent)}% {gap.gapPercent < 0 ? 'below' : 'above'}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>
    </Stack>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Paper withBorder p="md">
      <Text size="sm" c="dimmed">{label}</Text>
      <Text fz="xl" fw={600}>{value}</Text>
    </Paper>
  );
}
