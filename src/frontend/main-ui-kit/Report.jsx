import React, { useCallback, useEffect, useState } from 'react';
import { Text, Strong, Em, Lozenge, Stack, Inline, Spinner, Button, SectionMessage, Heading } from '@forge/react';
import { invoke } from '@forge/bridge';

const STATUS_APPEARANCE = { 'Agent-Ready': 'success', 'Needs work': 'inprogress', 'Not ready': 'removed' };
const SEVERITY_APPEARANCE = { high: 'removed', medium: 'moved', low: 'default' };
const AREAS = [['completeness', 'Completeness'], ['freshness', 'Freshness'], ['consistency', 'Consistency'], ['impact', 'Impact clarity']];
const TYPE_LABEL = { person: 'People', team: 'Teams', item: 'Linked work items', page: 'Spec pages' };

const message = (e) => String(e?.message ?? e);

export function Report({ issueKey }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(null);
  const [flash, setFlash] = useState(null);

  const load = useCallback((force) => {
    setLoading(true);
    setError(null);
    invoke('analyze', { issueKey, force }).then(setResult).catch((e) => setError(message(e))).finally(() => setLoading(false));
  }, [issueKey]);

  useEffect(() => { if (issueKey) load(false); }, [issueKey, load]);

  const act = (name, okText) => {
    setBusy(name);
    setFlash(null);
    invoke(name, { issueKey })
      .then(() => { setFlash({ appearance: 'success', text: okText }); load(true); })
      .catch((e) => setFlash({ appearance: 'error', text: message(e) }))
      .finally(() => setBusy(null));
  };

  if (loading && !result) return <Inline space="space.100"><Spinner size="small" /><Text>Analysing {issueKey}: reading links, pages and the Teamwork Graph...</Text></Inline>;
  if (error) return <SectionMessage appearance="error" title="Analysis failed"><Text>{error}</Text></SectionMessage>;
  if (!result) return null;
  if (!result.found) return <SectionMessage appearance="warning" title="Issue not available"><Text>{result.error}</Text></SectionMessage>;

  const groups = {};
  for (const b of result.blast) (groups[b.type] ??= []).push(b);

  return (
    <Stack space="space.200">
      <Inline space="space.150" alignBlock="center">
        <Lozenge appearance={STATUS_APPEARANCE[result.status] ?? 'default'} isBold>{result.status}</Lozenge>
        <Heading size="large">{result.score} / 100</Heading>
        {!result.final && <Lozenge appearance="moved">incomplete</Lozenge>}
        {result.cached && <Text><Em>cached</Em></Text>}
      </Inline>

      {!result.final && (
        <SectionMessage appearance="warning" title="Some sources could not be read">
          <Text>{result.pack.incomplete.join(', ')}. The score is provisional and the ticket cannot be marked Agent-Ready.</Text>
        </SectionMessage>
      )}

      {result.pack.degraded?.length > 0 && (
        <SectionMessage appearance="information" title="Blast radius may be incomplete">
          <Text>Teamwork Graph data was temporarily unavailable ({result.pack.degraded.join(', ')}). The readiness verdict is not affected. Re-run to retry.</Text>
        </SectionMessage>
      )}

      <Stack space="space.050">
        <Heading size="small">Score breakdown</Heading>
        {AREAS.map(([k, label]) => {
          const c = result.components[k];
          return (
            <Stack key={k} space="space.0">
              <Text><Strong>{label}</Strong>: {c.score} / {c.max}</Text>
              {c.lost.map((l, i) => <Text key={i}>   - {l.reason} (-{l.points})</Text>)}
            </Stack>
          );
        })}
      </Stack>

      <Stack space="space.100">
        <Heading size="small">Findings ({result.findings.length})</Heading>
        {result.findings.length === 0 && <Text>No contradictions or conflicts found.</Text>}
        {result.findings.map((f, i) => (
          <Stack key={i} space="space.050">
            <Inline space="space.100"><Lozenge appearance={SEVERITY_APPEARANCE[f.severity]}>{f.severity}</Lozenge><Text><Strong>{f.title}</Strong></Text></Inline>
            {f.claimFromIssue && <Text>Ticket says: "{f.claimFromIssue}"</Text>}
            {f.claimFromPage && <Text>Page says: "{f.claimFromPage}"</Text>}
            {f.explanation && <Text><Em>{f.explanation}</Em></Text>}
            {f.suggestedFix && <Text>Fix: {f.suggestedFix}</Text>}
          </Stack>
        ))}
      </Stack>

      <Stack space="space.100">
        <Heading size="small">Blast radius</Heading>
        {result.blast.length === 0 && <Text>No affected people, teams or items were found.</Text>}
        {Object.entries(TYPE_LABEL).map(([type, label]) => groups[type] && (
          <Stack key={type} space="space.050">
            <Text><Strong>{label} ({groups[type].length})</Strong></Text>
            {groups[type].map((b) => <Text key={b.id}>{b.name}: {b.reasons[0]}{b.reasons.length > 1 ? ` (+${b.reasons.length - 1} more)` : ''}</Text>)}
          </Stack>
        ))}
      </Stack>

      {result.notes.length > 0 && (
        <Stack space="space.050"><Heading size="small">Notes</Heading>{result.notes.map((n, i) => <Text key={i}>{n}</Text>)}</Stack>
      )}

      {result.audit?.length > 0 && (
        <Stack space="space.050">
          <Heading size="small">Recent actions on this ticket</Heading>
          {result.audit.map((a, i) => <Text key={i}>{new Date(a.at).toLocaleString()}: {a.action}{a.status ? ` (${a.status}, ${a.score}/100)` : ''}</Text>)}
        </Stack>
      )}

      {flash && <SectionMessage appearance={flash.appearance}><Text>{flash.text}</Text></SectionMessage>}

      <Inline space="space.100">
        <Button onClick={() => load(true)} isDisabled={loading || busy !== null}>Re-run analysis</Button>
        <Button onClick={() => act('postFindings', 'Findings posted as a comment on the issue.')} isDisabled={busy !== null}>Post findings as comment</Button>
        <Button appearance="primary" onClick={() => act('markReady', 'Label "agent-ready" added.')} isDisabled={busy !== null || result.status !== 'Agent-Ready'}>Mark Agent-Ready</Button>
      </Inline>
    </Stack>
  );
}
