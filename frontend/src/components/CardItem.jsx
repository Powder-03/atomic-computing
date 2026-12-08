import { Draggable } from '@hello-pangea/dnd';
import { AlignLeft } from 'lucide-react';

export default function CardItem({ card, index, canEdit, onSelect }) {
  return (
    <Draggable draggableId={`card-${card.id}`} index={index} isDragDisabled={!canEdit}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onSelect(card)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(card);
            }
          }}
          className={`group rounded-xl bg-white p-3 border text-left transition select-none ${
            snapshot.isDragging
              ? 'border-indigo-400 shadow-lg ring-2 ring-indigo-500/30 rotate-1'
              : 'border-slate-200/90 shadow-xs hover:border-indigo-300 hover:shadow-sm'
          } ${canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        >
          <p className="text-sm font-medium text-slate-800 leading-snug break-words">
            {card.title}
          </p>
          {card.description && (
            <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
              <AlignLeft className="w-3 h-3 shrink-0" />
              <span className="truncate">{card.description}</span>
            </div>
          )}
        </div>
      )}
    </Draggable>
  );
}
