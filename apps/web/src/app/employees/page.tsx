'use client';

import { Alert, Anchor, Button, Group, Modal, Pagination, Select, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { EmployeeForm } from '@/components/EmployeeForm';
import { ImportDialog } from '@/components/ImportDialog';
import { SalaryHistory } from '@/components/SalaryHistory';
import { formatMoney, formatNumber, request, type Employee, type Reference } from '@/lib/api';

const PAGE_SIZE = 20;
const SORTS = [
  { value: 'fullName:asc', label: 'Name' },
  { value: 'salary:desc', label: 'Highest salary' },
  { value: 'salary:asc', label: 'Lowest salary' },
  { value: 'hireDate:desc', label: 'Newest first' },
];

export default function EmployeesPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 250);
  const [country, setCountry] = useState<string | null>(null);
  const [department, setDepartment] = useState<string | null>(null);
  const [sort, setSort] = useState('fullName:asc');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Employee | null>(null);
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState<Employee | null>(null);

  const [sortField, order] = sort.split(':');
  const query = new URLSearchParams({ search: debouncedSearch, sort: sortField!, order: order!, page: String(page), pageSize: String(PAGE_SIZE) });
  if (country) query.set('country', country);
  if (department) query.set('department', department);

  const reference = useQuery({ queryKey: ['reference'], queryFn: () => request<Reference>('/reference') });
  const employees = useQuery({
    queryKey: ['employees', query.toString()],
    queryFn: () => request<{ items: Employee[]; total: number }>(`/employees?${query}`),
    placeholderData: keepPreviousData, // keep the old page visible while the next one loads
  });

  // Every filter starts again at the first page.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };
  const { items = [], total = 0 } = employees.data ?? {};

  return (
    <Stack>
      <Group justify="space-between">
        <div>
          <Title order={2}>Employees</Title>
          <Text c="dimmed" size="sm">{employees.data ? `${formatNumber(total)} found` : 'Loading'}</Text>
        </div>
        <Group>
          <Button variant="default" onClick={() => setImporting(true)}>Import</Button>
          <Button disabled={!reference.data} onClick={() => setEditing('new')}>Add employee</Button>
        </Group>
      </Group>

      <Group>
        <TextInput
          flex={1}
          miw={220}
          aria-label="Search"
          placeholder="Search by name or email"
          value={search}
          onChange={(event) => filter(setSearch)(event.currentTarget.value)}
        />
        <Select
          aria-label="Country"
          placeholder="All countries"
          clearable
          searchable
          data={reference.data?.countries.map(({ code, name }) => ({ value: code, label: name }))}
          value={country}
          onChange={filter(setCountry)}
        />
        <Select
          aria-label="Department"
          placeholder="All departments"
          clearable
          data={reference.data?.departments}
          value={department}
          onChange={filter(setDepartment)}
        />
        <Select aria-label="Sort by" allowDeselect={false} data={SORTS} value={sort} onChange={(value) => value && filter(setSort)(value)} />
      </Group>

      {employees.isError && <Alert color="red">{employees.error.message}</Alert>}
      <Table.ScrollContainer minWidth={900}>
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Job title</Table.Th>
              <Table.Th>Department</Table.Th>
              <Table.Th>Country</Table.Th>
              <Table.Th ta="right">Yearly salary</Table.Th>
              <Table.Th>Hired</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {items.map((employee) => (
              <Table.Tr key={employee.id}>
                <Table.Td>
                  <Anchor component="button" type="button" size="sm" onClick={() => setViewing(employee)}>{employee.fullName}</Anchor>
                  <Text size="xs" c="dimmed">{employee.email}</Text>
                </Table.Td>
                <Table.Td>{employee.jobTitle}</Table.Td>
                <Table.Td>{employee.department}</Table.Td>
                <Table.Td>{employee.countryName}</Table.Td>
                <Table.Td ta="right">{formatMoney(employee.salary, employee.currency)}</Table.Td>
                <Table.Td>{employee.hireDate}</Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap" justify="flex-end">
                    <Button size="compact-sm" variant="subtle" onClick={() => setEditing(employee)}>Edit</Button>
                    <Button size="compact-sm" variant="subtle" color="red" onClick={() => setDeleting(employee)}>Delete</Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {employees.data && total === 0 && <Text ta="center" c="dimmed">No employees match these filters.</Text>}
      <Pagination total={Math.ceil(total / PAGE_SIZE)} value={page} onChange={setPage} />

      {viewing && <SalaryHistory employee={viewing} onClose={() => setViewing(null)} />}
      {editing && reference.data && (
        <EmployeeForm employee={editing === 'new' ? null : editing} reference={reference.data} onClose={() => setEditing(null)} />
      )}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      {deleting && <DeleteDialog employee={deleting} onClose={() => setDeleting(null)} />}
    </Stack>
  );
}

function DeleteDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: () => request(`/employees/${employee.id}`, 'DELETE'),
    onSuccess: () => {
      notifications.show({ color: 'green', message: `${employee.fullName} was deleted` });
      void client.invalidateQueries();
      onClose();
    },
  });
  return (
    <Modal opened onClose={onClose} title={`Delete ${employee.fullName}?`} centered>
      <Text size="sm">They will no longer appear in the list or in the salary insights.</Text>
      {remove.isError && <Alert mt="md" color="red">{remove.error.message}</Alert>}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose}>Cancel</Button>
        <Button color="red" loading={remove.isPending} onClick={() => remove.mutate()}>Delete</Button>
      </Group>
    </Modal>
  );
}
