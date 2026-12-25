import { Alert, Drawer, Loader, Text, Timeline } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { formatMoney, request, type Employee, type SalaryChange } from '@/lib/api';

export function SalaryHistory({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const history = useQuery({
    queryKey: ['salary-history', employee.id],
    queryFn: () => request<{ items: SalaryChange[] }>(`/employees/${employee.id}/salary-history`),
  });
  const items = history.data?.items ?? [];

  return (
    <Drawer opened onClose={onClose} position="right" title={`Salary history of ${employee.fullName}`}>
      <Text c="dimmed" size="sm" mb="lg">{employee.jobTitle}, {employee.countryName}</Text>
      {history.isPending && <Loader />}
      {history.isError && <Alert color="red">{history.error.message}</Alert>}
      <Timeline active={0} bulletSize={14} lineWidth={2}>
        {items.map((change, index) => (
          <Timeline.Item key={change.id} title={formatMoney(change.salary, change.currency)}>
            <Text size="sm">{change.reason}{describeChange(change, items[index + 1])}</Text>
            <Text size="xs" c="dimmed">{change.changedAt.slice(0, 10)}</Text>
          </Timeline.Item>
        ))}
      </Timeline>
    </Drawer>
  );
}

function describeChange(change: SalaryChange, previous?: SalaryChange): string {
  if (!previous || previous.currency !== change.currency) return ''; // different currencies cannot be compared
  const percent = (change.salary / previous.salary - 1) * 100;
  return ` (${percent > 0 ? '+' : ''}${percent.toFixed(1)}%)`;
}
