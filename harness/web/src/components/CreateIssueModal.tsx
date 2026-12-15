import {
  Alert,
  Button,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  TextArea,
  TextField,
} from '@heroui/react';
import { useState } from 'react';
import type {
  CreateIssuePayload,
  DocSummary,
  IssuePriority,
  IssueRepo,
  IssueStatus,
  IssueType,
} from '../types';
import {
  ISSUE_PRIORITIES,
  ISSUE_REPOS,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  PRIORITY_META,
  REPO_META,
  STATUS_META,
  TYPE_META,
} from '../utils';

interface CreateIssueModalProps {
  isOpen: boolean;
  docs: DocSummary[];
  onClose: () => void;
  onCreateIssue: (payload: CreateIssuePayload) => Promise<void>;
}

export function CreateIssueModal({
  isOpen,
  docs,
  onClose,
  onCreateIssue,
}: CreateIssueModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<IssueType>('task');
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [status, setStatus] = useState<IssueStatus>('backlog');
  const [repo, setRepo] = useState<IssueRepo>('web');
  const [assignee, setAssignee] = useState('AI Agent');
  const [docPath, setDocPath] = useState<string>('none');
  const [labelsInput, setLabelsInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setType('task');
    setPriority('medium');
    setStatus('backlog');
    setRepo('web');
    setAssignee('AI Agent');
    setDocPath('none');
    setLabelsInput('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Judul tugas perlu diisi dulu.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const labels = labelsInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      await onCreateIssue({
        title: trimmedTitle,
        description: description.trim(),
        type,
        priority,
        status,
        repo,
        assignee: assignee.trim() || 'AI Agent',
        docPath: docPath === 'none' ? null : docPath,
        labels,
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tugas baru belum bisa disimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal.Root
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          onClose();
        }
      }}
    >
      <Modal.Backdrop>
        <Modal.Container size="lg" placement="center" scroll="inside">
          <Modal.Dialog>
            <form onSubmit={handleSubmit}>
              <Modal.Header className="flex items-center justify-between border-b border-separator pb-3">
                <Modal.Heading>Tugas Baru</Modal.Heading>
                <Modal.CloseTrigger />
              </Modal.Header>

              <Modal.Body className="space-y-4 py-4">
                {error && (
                  <Alert.Root status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{error}</Alert.Description>
                    </Alert.Content>
                  </Alert.Root>
                )}

                <TextField.Root fullWidth isRequired>
                  <Label className="mb-1 block text-xs font-medium text-foreground">Title</Label>
                  <Input.Root
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Tambah halaman profil pengguna"
                  />
                </TextField.Root>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Select.Root
                    aria-label="Repo tujuan"
                    value={repo}
                    onChange={(val) => {
                      if (val) setRepo(String(val) as IssueRepo);
                    }}
                    fullWidth
                  >
                    <Label className="mb-1 block text-xs font-medium text-foreground">Repo</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {ISSUE_REPOS.map((item) => (
                          <ListBox.Item key={item} id={item} textValue={REPO_META[item].label}>
                            {REPO_META[item].label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select.Root>

                  <Select.Root
                    aria-label="Jenis tugas"
                    value={type}
                    onChange={(val) => {
                      if (val) setType(String(val) as IssueType);
                    }}
                    fullWidth
                  >
                    <Label className="mb-1 block text-xs font-medium text-foreground">Type</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {ISSUE_TYPES.map((item) => (
                          <ListBox.Item key={item} id={item} textValue={TYPE_META[item].label}>
                            {TYPE_META[item].label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select.Root>

                  <Select.Root
                    aria-label="Prioritas tugas"
                    value={priority}
                    onChange={(val) => {
                      if (val) setPriority(String(val) as IssuePriority);
                    }}
                    fullWidth
                  >
                    <Label className="mb-1 block text-xs font-medium text-foreground">
                      Priority
                    </Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {ISSUE_PRIORITIES.map((item) => (
                          <ListBox.Item key={item} id={item} textValue={PRIORITY_META[item].label}>
                            {PRIORITY_META[item].label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select.Root>

                  <Select.Root
                    aria-label="Status tugas"
                    value={status}
                    onChange={(val) => {
                      if (val) setStatus(String(val) as IssueStatus);
                    }}
                    fullWidth
                  >
                    <Label className="mb-1 block text-xs font-medium text-foreground">Status</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {ISSUE_STATUSES.map((item) => (
                          <ListBox.Item key={item} id={item} textValue={STATUS_META[item].label}>
                            {STATUS_META[item].label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select.Root>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField.Root fullWidth>
                    <Label className="mb-1 block text-xs font-medium text-foreground">
                      Assignee
                    </Label>
                    <Input.Root
                      value={assignee}
                      onChange={(e) => setAssignee(e.target.value)}
                      placeholder="AI Agent atau Product Owner"
                    />
                  </TextField.Root>

                  <Select.Root
                    aria-label="Linked doc"
                    value={docPath}
                    onChange={(val) => {
                      if (val) setDocPath(String(val));
                    }}
                    fullWidth
                  >
                    <Label className="mb-1 block text-xs font-medium text-foreground">
                      Linked Doc
                    </Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        <ListBox.Item id="none" textValue="None">
                          None
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                        {docs.map((doc) => (
                          <ListBox.Item key={doc.path} id={doc.path} textValue={doc.path}>
                            {doc.path}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select.Root>
                </div>

                <TextField.Root fullWidth>
                  <Label className="mb-1 block text-xs font-medium text-foreground">
                    Labels (pisahkan dengan koma)
                  </Label>
                  <Input.Root
                    value={labelsInput}
                    onChange={(e) => setLabelsInput(e.target.value)}
                    placeholder="api, ui, e2e"
                  />
                </TextField.Root>

                <TextField.Root fullWidth>
                  <Label className="mb-1 block text-xs font-medium text-foreground">Summary</Label>
                  <TextArea.Root
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tulis catatan atau detail yang perlu dikerjakan..."
                  />
                </TextField.Root>
              </Modal.Body>

              <Modal.Footer className="flex justify-end gap-2 border-t border-separator pt-3">
                <Button type="button" variant="ghost" onPress={onClose} isDisabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isDisabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
}
