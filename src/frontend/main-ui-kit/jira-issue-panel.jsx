import React from 'react';
import ForgeReconciler, { Text, useProductContext } from '@forge/react';
import { Report } from './Report';

const App = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) return <Text>Loading issue...</Text>;
  return <Report issueKey={issueKey} />;
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
