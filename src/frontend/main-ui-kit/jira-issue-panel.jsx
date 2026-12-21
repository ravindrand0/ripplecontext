import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, Strong, Lozenge, Stack, Inline, Spinner } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('probe').then(setData).catch((e) => setError(String(e?.message ?? e)));
  }, []);

  if (error) return <Text>RippleContext probe failed: {error}</Text>;
  if (!data) return <Inline space="space.100"><Spinner size="small" /><Text>Running RippleContext platform probes...</Text></Inline>;

  return (
    <Stack space="space.100">
      <Text><Strong>RippleContext Phase 0 probe for {data.issueKey}</Strong></Text>
      {data.results.map((r) => (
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
