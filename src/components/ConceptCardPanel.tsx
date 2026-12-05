import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { ConceptCardData } from '../shared/binarySearchData';

interface ConceptCardPanelProps {
  conceptCard: ConceptCardData;
  defaultOpen?: boolean;
}

export function ConceptCardPanel({
  conceptCard,
  defaultOpen = false,
}: ConceptCardPanelProps) {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);

  return (
    <section
      id="concept-card"
      aria-label="Official Concept Card"
      className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 p-5 sm:p-6 shadow-[0_12px_32px_rgba(6,4,14,0.3)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
            <BookOpen className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
            <span>Official Concept Card · Binary Search</span>
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-[#F8F7FC]">
            Learning Objective
          </h3>
          <p className="text-sm text-[#B8ADD9] leading-relaxed">
            {conceptCard.learningObjective}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#100D1C] border border-[#C4B5FD]/20 text-xs font-medium text-[#C4B5FD] hover:text-white hover:border-[#9B7BFF]/50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <span>{isOpen ? 'Hide Notes' : 'Read Notes'}</span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="mt-5 pt-5 border-t border-[#C4B5FD]/12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-semibold text-[#F8F7FC] mb-2.5">
              Learning Notes (Ascending Sorted Array)
            </h4>
            <ul className="space-y-2 text-sm text-[#B8ADD9] leading-relaxed list-disc pl-4">
              {conceptCard.algorithmSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#F8F7FC] mb-2.5">
              Important Invariants
            </h4>
            <ul className="space-y-2 text-sm text-[#B8ADD9] leading-relaxed list-disc pl-4">
              {conceptCard.importantNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
