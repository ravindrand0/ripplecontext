import React, { useState } from 'react';
import ForgeReconciler, { Text, Stack, Inline, Textfield, Button, Heading, Strong } from '@forge/react';
import { Report } from './Report';
import { SelfTest } from './SelfTest';

const KEY_RE = /^[A-Za-z][A-Za-z0-9_]+-\d+$/;

const App = () => {
  const [input, setInput] = useState('');
  const [issueKey, setIssueKey] = useState(null);
  const valid = KEY_RE.test(input.trim());

  return (
    <Stack space="space.200">
      <Heading size="large">RippleContext</Heading>
      <Text>Check whether a ticket is ready for an AI agent, and who it affects. Enter an issue key.</Text>
      <Inline space="space.100" alignBlock="end">
        <Textfield placeholder="PROJ-123" value={input} onChange={(e) => setInput(e.target.value)} />
        <Button appearance="primary" isDisabled={!valid} onClick={() => setIssueKey(input.trim().toUpperCase())}>Analyse</Button>
      </Inline>
      {input && !valid && <Text>Use the format <Strong>PROJ-123</Strong>.</Text>}
      {issueKey && <Report key={issueKey} issueKey={issueKey} />}
      <SelfTest />
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
