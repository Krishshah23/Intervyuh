import { Sparkles, RotateCw } from 'lucide-react';
import Card from './Card';
import Button from './Button';
import Alert from './Alert';
import Spinner from './Spinner';
import { useAiEnabled, useReanalyzeInterview } from '../hooks/queries';
import { timeAgo } from '../utils/format';
import { REFLECTION_SECTIONS } from '../utils/constants';

function hasReflection(interview) {
  return REFLECTION_SECTIONS.some(({ key }) => interview[key]?.trim());
}

function WeaknessList({ weaknesses }) {
  return (
    <ul className="flex flex-col gap-3">
      {weaknesses.map((w, i) => (
        <li key={`${w.category}-${i}`} className="text-sm">
          <p className="font-medium text-zinc-800 dark:text-zinc-200">{w.category}</p>
          {w.evidence && <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">“{w.evidence}”</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * What the reflection says to work on: Claude's analysis when it's available,
 * otherwise the keyword-based detection.
 */
export default function AnalysisCard({ interview, detectedWeaknesses = [], detectionSource }) {
  const aiEnabled = useAiEnabled();
  const reanalyze = useReanalyzeInterview(interview._id);
  const analysis = interview.analysis ?? { status: 'none' };
  const canAnalyze = aiEnabled && hasReflection(interview);

  const analyzeButton = (label) => (
    <Button variant="secondary" size="sm" onClick={() => reanalyze.mutate()} loading={reanalyze.isPending}>
      {label === 'Retry' ? <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
      {label}
    </Button>
  );

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">What to work on</h2>
        {canAnalyze && analysis.status === 'done' && analyzeButton('Re-analyze')}
        {canAnalyze && analysis.status === 'none' && analyzeButton('Analyze with AI')}
      </div>

      {reanalyze.isError && (
        <div className="mb-3">
          <Alert>{reanalyze.error.message}</Alert>
        </div>
      )}

      {analysis.status === 'pending' && (
        <p className="text-sm text-zinc-500 dark:text-zinc-400" role="status">
          <Spinner label="Claude is reading your reflection…" />
        </p>
      )}

      {analysis.status === 'failed' && (
        <Alert variant="warning" action={canAnalyze && analyzeButton('Retry')}>
          The AI analysis didn't finish{analysis.error ? `: ${analysis.error}` : '.'} Showing keyword matches instead.
        </Alert>
      )}

      {analysis.status === 'done' ? (
        <div className="flex flex-col gap-4">
          {analysis.summary && <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{analysis.summary}</p>}
          {analysis.strengths?.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-zinc-400">Strengths</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
                {analysis.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {analysis.weaknesses?.length > 0 ? (
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-zinc-400">Weaknesses</h3>
              <WeaknessList weaknesses={analysis.weaknesses} />
            </div>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">No clear weaknesses in this reflection.</p>
          )}
          <p className="text-xs text-zinc-400">
            Analyzed by Claude{analysis.analyzedAt ? ` ${timeAgo(analysis.analyzedAt)}` : ''}. It can be wrong; trust your own read first.
          </p>
        </div>
      ) : (
        analysis.status !== 'pending' && (
          <div className={analysis.status === 'failed' ? 'mt-4' : ''}>
            {detectionSource === 'keywords' && detectedWeaknesses.length > 0 ? (
              <>
                <WeaknessList weaknesses={detectedWeaknesses} />
                <p className="mt-3 text-xs text-zinc-400">Found by matching keywords in your reflection.</p>
              </>
            ) : (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {hasReflection(interview)
                  ? 'No weaknesses detected in this reflection.'
                  : 'Write a reflection to see what to work on.'}
              </p>
            )}
          </div>
        )
      )}
    </Card>
  );
}
