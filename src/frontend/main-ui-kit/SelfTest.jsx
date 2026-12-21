import React, { useState } from 'react';
import { Text, Strong, Lozenge, Stack, Inline, Spinner, Button, Heading } from '@forge/react';
import { invoke } from '@forge/bridge';

export function SelfTest() {
  const [out, setOut] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = () => {
    setLoading(true);
    setError(null);
    invoke('selfTest').then(setOut).catch((e) => setError(String(e?.message ?? e))).finally(() => setLoading(false));
  };

  return (
    <Stack space="space.100">
      <Heading size="small">Setup check</Heading>
      <Text>Checks that Jira, Confluence, the Teamwork Graph, storage and the language model all work for you on this site.</Text>
      <Inline space="space.100"><Button onClick={run} isDisabled={loading}>Run self-test</Button>{loading && <Spinner size="small" />}</Inline>
      {error && <Text>Self-test failed to run: {error}</Text>}
      {out && (
        <Stack space="space.050">
          <Text><Strong>{out.ok ? 'All checks passed.' : 'Some checks failed.'}</Strong></Text>
          {out.checks.map((c) => (
            <Stack key={c.name} space="space.0">
              <Inline space="space.100"><Lozenge appearance={c.ok ? 'success' : 'removed'}>{c.ok ? 'OK' : 'FAIL'}</Lozenge><Text>{c.name} ({c.ms} ms): {c.detail}</Text></Inline>
              {!c.ok && c.hint && <Text>   Fix: {c.hint}</Text>}
            </Stack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
