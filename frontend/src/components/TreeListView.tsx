import { AlertTriangle, ChevronRight, Clock3 } from 'lucide-react';
import type { Domain, KnowledgeNode } from '../api/types';
import { MASTERY_META } from '../constants/labels';
import { formatMinutes } from '../utils/format';
import { MasteryBadge, PriorityBadge } from './StatusBadges';

interface TreeListViewProps {
  domains: Domain[];
  nodes: KnowledgeNode[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

export function TreeListView({
  domains,
  nodes,
  selectedNodeId,
  onSelectNode,
}: TreeListViewProps) {
  const grouped = domains
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((domain) => ({
      domain,
      nodes: nodes
        .filter((n) => n.domain_id === domain.id)
        .sort((a, b) => a.sort_order - b.sort_order),
    }))
    .filter((group) => group.nodes.length > 0);

  // Include any orphan nodes whose domain wasn't returned (defensive)
  const knownDomainIds = new Set(domains.map((d) => d.id));
  const otherNodes = nodes.filter((n) => !knownDomainIds.has(n.domain_id));

  return (
    <div className="space-y-6">
      {grouped.map(({ domain, nodes: domainNodes }) => {
        const masteredInGroup = domainNodes.filter(
          (n) => n.mastery_status === 'mastered',
        ).length;
        return (
          <section
            key={domain.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900">{domain.name}</h2>
                {domain.description && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                    {domain.description}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                已掌握 {masteredInGroup} / {domainNodes.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {domainNodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const borderClass =
                  MASTERY_META[node.mastery_status]?.cardBorderClass ??
                  'border-slate-200';
                const unmetCount = node.unmet_prerequisites.length;

                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onSelectNode(node.id)}
                    className={`group flex min-h-[144px] flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:shadow-md ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/40 ring-2 ring-sky-200'
                        : `${borderClass} bg-white hover:border-sky-300`
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold leading-snug text-slate-900 group-hover:text-sky-700">
                          {node.title}
                        </h3>
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 group-hover:text-sky-500" />
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {node.plain_intro}
                      </p>
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={node.priority} />
                        <MasteryBadge status={node.mastery_status} />
                        {unmetCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                            <AlertTriangle className="h-3 w-3" />
                            {unmetCount} 个未掌握前置
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          预计 {formatMinutes(node.estimated_minutes)}
                        </span>
                        <span>
                          已学 {node.logged_minutes} 分钟 · 任务 {node.completed_task_count}/
                          {node.linked_task_count}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {otherNodes.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">其他领域节点</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {otherNodes.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => onSelectNode(node.id)}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-sky-300 hover:shadow-sm"
              >
                <h3 className="text-sm font-semibold text-slate-900">{node.title}</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <PriorityBadge priority={node.priority} />
                  <MasteryBadge status={node.mastery_status} />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
