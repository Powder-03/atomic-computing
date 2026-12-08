import { useState } from 'react';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { Plus, X } from 'lucide-react';
import ListColumn from './ListColumn';

export default function KanbanBoard({
  board,
  onCreateList,
  onRenameList,
  onDeleteList,
  onMoveList,
  onCreateCard,
  onMoveCard,
  onSelectCard,
}) {
  const [addingList, setAddingList] = useState(false);
  const [listTitle, setListTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canEdit = board.role === 'owner' || board.role === 'member';

  async function handleAddList(e) {
    e.preventDefault();
    const trimmed = listTitle.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await onCreateList(trimmed);
      setListTitle('');
      setAddingList(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleDragEnd(result) {
    const { destination, source, draggableId, type } = result;
    if (!destination || !canEdit) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    if (type === 'LIST') {
      const listId = Number(draggableId.replace('list-', ''));
      onMoveList(listId, source.index, destination.index);
      return;
    }

    if (type === 'CARD') {
      const cardId = Number(draggableId.replace('card-', ''));
      const sourceListId = Number(source.droppableId.replace('list-cards-', ''));
      const targetListId = Number(destination.droppableId.replace('list-cards-', ''));
      onMoveCard(cardId, sourceListId, targetListId, source.index, destination.index);
    }
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="max-w-[1600px] mx-auto flex items-start gap-4 pb-4">
        <Droppable droppableId="board-lists" direction="horizontal" type="LIST">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="flex items-start gap-4"
            >
              {board.lists.map((list, idx) => (
                <ListColumn
                  key={list.id}
                  list={list}
                  index={idx}
                  canEdit={canEdit}
                  onRenameList={onRenameList}
                  onDeleteList={onDeleteList}
                  onCreateCard={onCreateCard}
                  onSelectCard={onSelectCard}
                />
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>

        {canEdit && (
          <div className="w-72 shrink-0">
            {addingList ? (
              <form
                onSubmit={handleAddList}
                className="rounded-2xl bg-white border border-slate-200 shadow-xs p-3 space-y-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={listTitle}
                  maxLength={120}
                  onChange={(e) => setListTitle(e.target.value)}
                  placeholder="Enter list title..."
                  className="w-full rounded-lg border border-indigo-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
                  >
                    Add List
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingList(false);
                      setListTitle('');
                    }}
                    aria-label="Cancel add list"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingList(true)}
                className="w-full flex items-center gap-2 rounded-2xl bg-white/75 hover:bg-white border border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 shadow-2xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add another list
              </button>
            )}
          </div>
        )}
      </div>
    </DragDropContext>
  );
}
