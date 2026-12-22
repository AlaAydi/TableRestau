import { useEffect, useMemo, useState } from 'react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import './App.css'

type StockItem = {
  id: number
  item: string
  quantity: number
  unit: string
  category: string
  price: number
}

const initialItems: StockItem[] = [
  { id: 1, item: 'bun 4', quantity: 4, unit: 'pcs', category: 'Bakery', price: 0 },
  { id: 2, item: 'bun 2', quantity: 2, unit: 'pcs', category: 'Bakery', price: 0 },
  { id: 3, item: 'MOZARILLA(ps)', quantity: 0, unit: 'pcs', category: 'Cheese', price: 0 },
  { id: 4, item: 'poule de biffe', quantity: 0, unit: 'pcs', category: 'Main', price: 0 },
  { id: 5, item: 'toast', quantity: 0, unit: 'pcs', category: 'Bakery', price: 0 },
  { id: 6, item: 'cheasepoule', quantity: 0, unit: 'pcs', category: 'Main', price: 0 },
  { id: 7, item: 'line presse', quantity: 0, unit: 'pcs', category: 'Other', price: 0 },
  { id: 8, item: 'mozarella rappe', quantity: 0, unit: 'pcs', category: 'Cheese', price: 0 },
]

function PlusIcon() { return <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg> }
function DownloadIcon() { return <svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" /></svg> }
function EditIcon() { return <svg viewBox="0 0 24 24"><path d="M4 20h4l11-11-4-4L4 16v4Zm9-13 4 4" /></svg> }
function TrashIcon() { return <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg> }
function SearchIcon() { return <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg> }

function App() {
  const [items, setItems] = useState<StockItem[]>(() => {
    const saved = localStorage.getItem('restaurant-stock-items')
    return saved ? JSON.parse(saved) : initialItems
  })
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState<StockItem | null>(null)

  useEffect(() => {
    localStorage.setItem('restaurant-stock-items', JSON.stringify(items))
  }, [items])

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? items.filter((item) =>
      item.item.toLowerCase().includes(term) || item.category.toLowerCase().includes(term)
    ) : items
  }, [items, search])

  const lowStockCount = items.filter((item) => item.quantity <= 2).length
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0)

  const startAdd = () => {
    const newItem: StockItem = { id: Date.now(), item: '', quantity: 0, unit: 'pcs', category: 'Other', price: 0 }
    setSearch('')
    setItems((current) => [...current, newItem])
    setDraft(newItem)
    setEditingId(newItem.id)
  }

  const startEdit = (item: StockItem) => {
    setDraft({ ...item })
    setEditingId(item.id)
  }

  const saveDraft = () => {
    if (!draft || !draft.item.trim()) return
    const normalized = { ...draft, item: draft.item.trim() }
    setItems((current) => current.some((item) => item.id === draft.id)
      ? current.map((item) => item.id === draft.id ? normalized : item)
      : [...current, normalized])
    setDraft(null)
    setEditingId(null)
  }

  const deleteItem = (id: number) => setItems((current) => current.filter((item) => item.id !== id))

  const cancelEdit = () => {
    if (draft && !draft.item.trim()) {
      setItems((current) => current.filter((item) => item.id !== draft.id))
    }
    setEditingId(null)
    setDraft(null)
  }

  const exportPdf = () => {
    const doc = new jsPDF()
    doc.setFontSize(18)
    doc.text('Restaurant Stock Report', 14, 18)
    doc.setFontSize(10)
    doc.setTextColor(100)
    doc.text(`Generated ${new Date().toLocaleDateString()} - ${items.length} items`, 14, 26)
    autoTable(doc, {
      startY: 32,
      head: [['Item', 'Quantity', 'Unit', 'Category', 'Price']],
      body: items.map((item) => [item.item, item.quantity, item.unit, item.category, item.price ? `${item.price.toFixed(2)} DT` : '-']),
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [25, 83, 63] },
      alternateRowStyles: { fillColor: [245, 248, 246] },
    })
    doc.save('restaurant-stock-report.pdf')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div><strong>RestoStock</strong><span>Inventory management</span></div>
        </div>
        <div className="header-actions">
          <button className="button button-secondary" type="button" onClick={exportPdf}><DownloadIcon /><span>Export PDF</span></button>
          <button className="button button-primary" type="button" onClick={startAdd}><PlusIcon /><span>Add item</span></button>
        </div>
      </header>

      <section className="content">
        <div className="page-heading">
          <div><p className="eyebrow">STOCK OVERVIEW</p><h1>Restaurant inventory</h1></div>
          <div className="stats">
            <div className="stat"><span>Items</span><strong>{items.length}</strong></div>
            <div className="stat"><span>Total units</span><strong>{totalUnits}</strong></div>
            <div className="stat stat-alert"><span>Low stock</span><strong>{lowStockCount}</strong></div>
          </div>
        </div>

        <section className="table-card">
          <div className="table-toolbar">
            <div><h2>Stock list</h2><p>{filteredItems.length} of {items.length} items</p></div>
            <label className="search"><SearchIcon /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items..." /></label>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr><th>Item</th><th>Quantity</th><th>Unit</th><th>Category</th><th>Price</th><th className="actions-heading">Actions</th></tr></thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id} className={editingId === item.id ? 'editing-row' : ''}>
                    {editingId === item.id && draft ? (
                      <>
                        <td data-label="Item"><input className="cell-input" value={draft.item} onChange={(e) => setDraft({ ...draft, item: e.target.value })} aria-label="Item name" /></td>
                        <td data-label="Quantity"><input className="cell-input number-input" type="number" min="0" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: Math.max(0, Number(e.target.value)) })} aria-label="Quantity" /></td>
                        <td data-label="Unit"><input className="cell-input" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} aria-label="Unit" /></td>
                        <td data-label="Category"><input className="cell-input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} aria-label="Category" /></td>
                        <td data-label="Price"><input className="cell-input number-input" type="number" min="0" step="0.01" value={draft.price} onChange={(e) => setDraft({ ...draft, price: Math.max(0, Number(e.target.value)) })} aria-label="Price" /></td>
                        <td className="row-actions" data-label="Actions">
                          <button className="text-action save" type="button" onClick={saveDraft} disabled={!draft.item.trim()}>Save</button>
                          <button className="text-action cancel" type="button" onClick={cancelEdit}>Cancel</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td data-label="Item"><strong className="item-name">{item.item}</strong></td>
                        <td data-label="Quantity"><span className={`quantity ${item.quantity <= 2 ? 'low' : ''}`}>{item.quantity}</span></td>
                        <td data-label="Unit">{item.unit}</td>
                        <td data-label="Category"><span className="category-pill">{item.category}</span></td>
                        <td data-label="Price">{item.price ? `${item.price.toFixed(2)} DT` : '-'}</td>
                        <td className="row-actions" data-label="Actions">
                          <button className="icon-button" type="button" onClick={() => startEdit(item)} aria-label={`Edit ${item.item}`}><EditIcon /></button>
                          <button className="icon-button danger" type="button" onClick={() => deleteItem(item.id)} aria-label={`Delete ${item.item}`}><TrashIcon /></button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredItems.length === 0 && <div className="empty-state"><strong>No items found</strong><span>Try another search or add a new item.</span></div>}
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
