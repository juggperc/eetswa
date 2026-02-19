export type ActivityState = {
  status: 'idle' | 'routing' | 'running' | 'error';
  title: string;
  detail?: string;
};
