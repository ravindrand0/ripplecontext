import React, { useState } from 'react';
import ForgeReconciler, { Text, Strong, Lozenge, Stack, Inline, Spinner, Textfield, Button } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [issueKey, setIssueKey] = useState('MOBL-27');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = () => {
    setLoading(true);
    setError(null);
    setData(null);
    invoke('probe', { issueKey })
      .then(setData)
      .catch((e) => setError(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  };

  return (
    <Stack space="space.150">
      <Text><Strong>RippleContext: Phase 0 platform probe</Strong></Text>
      <Inline space="space.100" alignBlock="end">
        <Textfield value={issueKey} onChange={(e) => setIssueKey(e.target.value)} />
        <Button appearance="primary" onClick={run}>Run probe</Button>
      </Inline>
      {loading && <Inline space="space.100"><Spinner size="small" /><Text>Running probes...</Text></Inline>}
      {error && <Text>Probe failed: {error}</Text>}
      {data && data.results.map((r) => (
        <Stack key={r.name} space="space.025">
          <Inline space="space.100">
            <Lozenge appearance={r.ok ? 'success' : 'removed'}>{r.ok ? 'OK' : 'FAIL'}</Lozenge>
            <Text><Strong>{r.name}</Strong> ({r.ms} ms)</Text>
          </Inline>
          <Text>{r.ok ? r.out : r.error}</Text>
        </Stack>
      ))}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
