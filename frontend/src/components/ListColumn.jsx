import { useState } from 'react';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { GripVertical, Plus, Trash2, X } from 'lucide-react';
import CardItem from './CardItem';

export default function ListColumn({
  list,
  index,
  canEdit,
  onRenameList,
  onDeleteList,
  onCreateCard,
  onSelectCard,
}) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(list.title);
  const [addingCard, setAddingCard] = useState(false);
  const [cardTitle, setCardTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSaveTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === list.title) {
      setEditingTitle(false);
      setTitleDraft(list.title);
      return;
    }
    try {
      await onRenameList(list.id, trimmed);
      setEditingTitle(false);
    } catch {
      setTitleDraft(list.title);
      setEditingTitle(false);
    }
  }

  async function handleAddCard(e) {
    e.preventDefault();
    const trimmed = cardTitle.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await onCreateCard(list.id, trimmed);
      setCardTitle('');
      setAddingCard(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Draggable draggableId={`list-${list.id}`} index={index} isDragDisabled={!canEdit}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={`w-76 shrink-0 rounded-2xl bg-slate-200/80 border flex flex-col max-h-[calc(100vh-11rem)] ${
            snapshot.isDragging ? 'border-indigo-400 shadow-xl' : 'border-slate-300/70'
          }`}
        >
          <div className="px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {canEdit && (
                <span
                  {...provided.dragHandleProps}
                  title="Drag list"
                  className="text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
              )}

              {editingTitle && canEdit ? (
                <input
                  type="text"
                  autoFocus
                  value={titleDraft}
                  maxLength={120}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={handleSaveTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(list.title);
                      setEditingTitle(false);
                    }
                  }}
                  className="w-full rounded-md bg-white border border-indigo-400 px-2 py-0.5 text-sm font-semibold text-slate-900 focus:outline-none"
                />
              ) : (
                <h2
                  onClick={() => {
                    if (!canEdit) return;
                    setTitleDraft(list.title);
                    setEditingTitle(true);
                  }}
                  className={`text-sm font-semibold text-slate-800 truncate ${
                    canEdit ? 'cursor-pointer hover:text-indigo-700' : ''
                  }`}
                >
                  {list.title}
                </h2>
              )}

              <span className="ml-1 shrink-0 rounded-full bg-slate-300/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {list.cards.length}
              </span>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete list "${list.title}" and its cards?`)) {
                    onDeleteList(list.id);
                  }
                }}
                aria-label={`Delete list ${list.title}`}
                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <Droppable droppableId={`list-cards-${list.id}`} type="CARD">
            {(dropProvided, dropSnapshot) => (
              <div
                ref={dropProvided.innerRef}
                {...dropProvided.droppableProps}
                className={`px-2.5 pb-2 space-y-2 overflow-y-auto list-scroll min-h-12 transition rounded-b-xl ${
                  dropSnapshot.isDraggingOver ? 'bg-indigo-100/60' : ''
                }`}
              >
                {list.cards.map((card, cardIndex) => (
                  <CardItem
                    key={card.id}
                    card={card}
                    index={cardIndex}
                    canEdit={canEdit}
                    onSelect={onSelectCard}
                  />
                ))}
                {dropProvided.placeholder}
              </div>
            )}
          </Droppable>

          {canEdit && (
            <div className="p-2.5 pt-1">
              {addingCard ? (
                <form onSubmit={handleAddCard} className="space-y-2">
                  <textarea
                    rows={2}
                    autoFocus
                    value={cardTitle}
                    maxLength={200}
                    onChange={(e) => setCardTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleAddCard(e);
                      }
                    }}
                    placeholder="Enter a title for this card..."
                    className="w-full rounded-xl bg-white border border-indigo-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
                    >
                      Add Card
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCard(false);
                        setCardTitle('');
                      }}
                      aria-label="Cancel add card"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-300/60 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCard(true)}
                  className="w-full flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-300/70 hover:text-slate-900 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add a card
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Draggable>
  );
}
