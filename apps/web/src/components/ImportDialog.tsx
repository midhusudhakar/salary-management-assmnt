import { Alert, Anchor, Button, FileInput, Group, Loader, Modal, ScrollArea, Stack, Table, Text } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { formatNumber, request, uploadCsv, type Import } from '@/lib/api';

const TEMPLATE =
  'fullName,email,jobTitle,department,country,employmentType,salary,hireDate\n' +
  'Asha Rao,asha.rao@example.com,Software Engineer,Engineering,India,full_time,2500000,2025-04-01\n';
const MAX_SHOWN = 100;

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const upload = useMutation({ mutationFn: uploadCsv });
  const id = upload.data?.id;
  const status = useQuery({
    queryKey: ['import', id],
    queryFn: () => request<Import>(`/imports/${id}`),
    enabled: id !== undefined,
    // Ask every second until the worker has finished.
    refetchInterval: ({ state }) => (state.data && state.data.status !== 'queued' ? false : 1_000),
  });
  const result = status.data;
  const imported = result?.importedRows ?? 0;

  // Show the new people in the list and the insights.
  useEffect(() => {
    if (imported > 0) for (const key of ['employees', 'reference', 'insights']) void client.invalidateQueries({ queryKey: [key] });
  }, [imported, client]);

  const error = upload.error ?? status.error;
  return (
    <Modal opened onClose={onClose} title="Import employees" size="lg">
      <Stack>
        {!id && (
          <>
            <Text size="sm">
              Upload a CSV file with up to 10,000 new employees.{' '}
              <Anchor size="sm" download="employees.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}>
                Download an example
              </Anchor>
            </Text>
            <FileInput label="CSV file" placeholder="Choose a file" accept=".csv,text/csv" value={file} onChange={setFile} />
          </>
        )}
        {error && <Alert color="red">{error.message}</Alert>}
        {id && !error && (!result || result.status === 'queued') && (
          <Group>
            <Loader size="sm" />
            <Text size="sm">Importing. If you close this window, the import continues.</Text>
          </Group>
        )}
        {result?.status === 'failed' && <Alert color="red">{result.errors[0]?.message}</Alert>}
        {result?.status === 'completed' && (
          <Alert color={result.errors.length ? 'yellow' : 'green'}>
            {formatNumber(result.importedRows)} of {formatNumber(result.totalRows)} employees were imported.
            {result.errors.length > 0 && ' Correct the rows below, and import only those again.'}
          </Alert>
        )}
        {result?.status === 'completed' && result.errors.length > 0 && (
          <ScrollArea.Autosize mah={280}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={70}>Row</Table.Th>
                  <Table.Th>Problem</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {result.errors.slice(0, MAX_SHOWN).map(({ row, message }) => (
                  <Table.Tr key={row}>
                    <Table.Td>{row}</Table.Td>
                    <Table.Td>{message}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            {result.errors.length > MAX_SHOWN && (
              <Text size="xs" c="dimmed">The first {MAX_SHOWN} of {formatNumber(result.errors.length)} problems.</Text>
            )}
          </ScrollArea.Autosize>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Close</Button>
          {!id && <Button disabled={!file} loading={upload.isPending} onClick={() => file && upload.mutate(file)}>Import</Button>}
        </Group>
      </Stack>
    </Modal>
  );
}
