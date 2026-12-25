import { Alert, Autocomplete, Button, Drawer, Group, NumberInput, Select, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, request, type Employee, type Reference } from '@/lib/api';

interface Props {
  employee: Employee | null; // null adds a new employee
  reference: Reference;
  onClose: () => void;
}

export function EmployeeForm({ employee, reference, onClose }: Props) {
  const client = useQueryClient();
  const form = useForm({
    initialValues: {
      fullName: employee?.fullName ?? '',
      email: employee?.email ?? '',
      jobTitle: employee?.jobTitle ?? '',
      department: employee?.department ?? null,
      countryCode: employee?.countryCode ?? null,
      employmentType: employee?.employmentType ?? 'full_time',
      salary: (employee?.salary ?? '') as number | string,
      hireDate: employee?.hireDate ?? '',
      salaryReason: '',
    },
  });
  const currencyOf = (code: string | null) => reference.countries.find((country) => country.code === code)?.currency;
  const currency = currencyOf(form.values.countryCode);

  const salaryChanged =
    employee !== null &&
    (Number(form.values.salary) !== employee.salary || form.values.countryCode !== employee.countryCode);

  const save = useMutation({
    mutationFn: (values: typeof form.values) => {
      const body = { ...values, salary: values.salary === '' ? undefined : Number(values.salary) };
      return employee
        ? request<Employee>(`/employees/${employee.id}`, 'PUT', { ...body, version: employee.version })
        : request<Employee>('/employees', 'POST', body);
    },
    onSuccess: (saved) => {
      notifications.show({ color: 'green', message: `${saved.fullName} was saved` });
      void client.invalidateQueries();
      onClose();
    },
    onError: (error) => {
      // The API holds the rules; its messages appear next to the fields.
      if (error instanceof ApiError) form.setErrors(error.fields);
      void client.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  return (
    <Drawer opened onClose={onClose} position="right" title={employee ? 'Edit employee' : 'Add employee'}>
      <form noValidate onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          {save.isError && <Alert color="red">{save.error.message}</Alert>}
          <TextInput label="Full name" withAsterisk {...form.getInputProps('fullName')} />
          <TextInput label="Email" withAsterisk {...form.getInputProps('email')} />
          <Autocomplete label="Job title" withAsterisk data={reference.jobTitles} {...form.getInputProps('jobTitle')} />
          <Select label="Department" withAsterisk data={reference.departments} {...form.getInputProps('department')} />
          <Select
            label="Country"
            withAsterisk
            searchable
            data={reference.countries.map(({ code, name }) => ({ value: code, label: name }))}
            {...form.getInputProps('countryCode')}
            onChange={(code) => {
              // An amount in rupees must not silently become the same amount in dollars.
              if (currencyOf(code) !== currency) form.setFieldValue('salary', '');
              form.setFieldValue('countryCode', code);
            }}
          />
          <NumberInput
            label={`Yearly salary${currency ? ` (${currency})` : ''}`}
            withAsterisk
            hideControls
            thousandSeparator=","
            decimalScale={2}
            disabled={!currency}
            placeholder={currency ? '' : 'Choose a country first'}
            {...form.getInputProps('salary')}
          />
          {salaryChanged && (
            <TextInput
              label="Reason for the salary change"
              placeholder="For example: promotion"
              {...form.getInputProps('salaryReason')}
            />
          )}
          <Select
            label="Employment type"
            withAsterisk
            allowDeselect={false}
            data={[
              { value: 'full_time', label: 'Full time' },
              { value: 'part_time', label: 'Part time' },
              { value: 'contract', label: 'Contract' },
            ]}
            {...form.getInputProps('employmentType')}
          />
          <TextInput label="Hire date" type="date" withAsterisk {...form.getInputProps('hireDate')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save</Button>
          </Group>
        </Stack>
      </form>
    </Drawer>
  );
}
