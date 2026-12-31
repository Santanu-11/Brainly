import { useCallback, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Button from '../components/Button.tsx'
import Card from '../components/Card.tsx'
import { CreateContentModal } from '../components/CreateContentModal.tsx'
import { NotesModal } from '../components/NotesModal.tsx'
import { ShareModal } from '../components/ShareModal.tsx'
import { PlusIcon } from '../icons/PlusIcon.tsx'
import { ShareIcon } from '../icons/ShareIcon.tsx'
import { Sidebar, type Filter } from '../components/Sidebar.tsx'
import { useContent } from '../hooks/useContent.tsx'
import type { OwnContent } from '../types.ts'

const Dashboard = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>(useLocation().state?.filter ?? "all");
  const [editing, setEditing] = useState<OwnContent | null>(null);
  const {contents, hasMore, loadMore, loading, error, refresh, remove, retry} = useContent(filter);

  const closeNotes = useCallback(() => setEditing(null), []);
  const closeShare = useCallback(() => setShareOpen(false), []);

  return (
    <>
      <Sidebar filter={filter} onFilterChange={setFilter}/>
      <div className='p-4 md:ml-72 min-h-screen bg-gray-100'>
        <CreateContentModal open={modalOpen} onClose={()=>{
          setModalOpen(false);
          refresh();
        }}/>
        {shareOpen && <ShareModal onClose={closeShare}/>}
        {editing && <NotesModal content={editing} onClose={closeNotes} onSaved={() => {
          setEditing(null);
          refresh();
        }}/>}
        <div className="flex justify-end gap-4 pb-4">
          <Button onClick={()=>{
            setModalOpen(true)
          }} size="md" variant="primary" text="Add Content" startIcon={<PlusIcon size="md"/>}/>
          <Button onClick={()=>{
            setShareOpen(true)
          }} size="md" variant="secondary" text="Share Brain" startIcon={<ShareIcon className="w-5 h-5"/>}/>
        </div>

        {error && <p className="text-red-600 pb-4">{error}</p>}
        {loading && <p className="text-gray-500">Loading...</p>}
        {!loading && !error && contents.length === 0 && <p className="text-gray-500">
          {filter === "all" ? "Nothing saved yet. Click Add Content to save your first link." : "Nothing saved here yet."}
        </p>}

        <div className="flex gap-4 flex-wrap items-start">
          {contents.map((content) => <Card
                      key={content._id}
                      type={content.type}
                      link={content.link}
                      title={content.title}
                      status={content.status}
                      statusMessage={content.statusMessage}
                      onEditNotes={() => setEditing(content)}
                      onRetry={() => retry(content._id)}
                      onDelete={() => {
                        if (window.confirm(`Delete "${content.title}"?`)) remove(content._id);
                      }}
          />)}
        </div>
        {hasMore && <div className="flex justify-center pt-4">
          <Button onClick={loadMore} size="md" variant="secondary" text="Load more"/>
        </div>}
      </div>
    </>
  )
}

export default Dashboard
