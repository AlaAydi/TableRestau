import { useEffect, useMemo, useState } from 'react'
import { strToU8, zipSync } from 'fflate'
import './App.css'

type StockItem = {
  id: number
  item: string
  quantity: number
}

const itemsStorageKey = 'restaurant-stock-items'
const dateStorageKey = 'restaurant-transfer-date'
const destinationStorageKey = 'restaurant-transfer-destination'

const initialItems: StockItem[] = [
  { id: 1, item: 'bun 4', quantity: 4 },
  { id: 2, item: 'bun 2', quantity: 2 },
  { id: 3, item: 'MOZARILLA(ps)', quantity: 0 },
  { id: 4, item: 'poule de biffe', quantity: 0 },
  { id: 5, item: 'toast', quantity: 0 },
  { id: 6, item: 'cheasepoule', quantity: 0 },
  { id: 7, item: 'line presse', quantity: 0 },
  { id: 8, item: 'mozarella rappe', quantity: 0 },
]

function getInitialItems(): StockItem[] {
  const saved = localStorage.getItem(itemsStorageKey)
  if (!saved) return initialItems

  const parsed: unknown = JSON.parse(saved)
  if (!Array.isArray(parsed)) return initialItems

  return parsed.filter((item): item is StockItem =>
    typeof item === 'object'
    && item !== null
    && 'id' in item && typeof item.id === 'number'
    && 'item' in item && typeof item.item === 'string'
    && 'quantity' in item && typeof item.quantity === 'number',
  ).map(({ id, item, quantity }) => ({ id, item, quantity }))
}

function getToday(): string {
  const today = new Date()
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 10)
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] || character)
}

function PlusIcon() { return <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg> }
function DownloadIcon() { return <svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" /></svg> }
function EditIcon() { return <svg viewBox="0 0 24 24"><path d="M4 20h4l11-11-4-4L4 16v4Zm9-13 4 4" /></svg> }
function TrashIcon() { return <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg> }
function SearchIcon() { return <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg> }

function App() {
  const [items, setItems] = useState<StockItem[]>(getInitialItems)
  const [date, setDate] = useState(() => localStorage.getItem(dateStorageKey) || getToday())
  const [destination, setDestination] = useState(() => localStorage.getItem(destinationStorageKey) || 'CHILIS LAC')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState<StockItem | null>(null)

  useEffect(() => {
    localStorage.setItem(itemsStorageKey, JSON.stringify(items))
  }, [items])

  useEffect(() => {
    localStorage.setItem(dateStorageKey, date)
  }, [date])

  useEffect(() => {
    localStorage.setItem(destinationStorageKey, destination)
  }, [destination])

  const filteredItems = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return term ? items.filter((item) => item.item.toLocaleLowerCase().includes(term)) : items
  }, [items, search])

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)

  const startAdd = () => {
    const newItem: StockItem = { id: Date.now(), item: '', quantity: 0 }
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
    setItems((current) => current.map((item) => item.id === draft.id ? normalized : item))
    setDraft(null)
    setEditingId(null)
  }

  const deleteItem = (id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
    if (editingId === id) {
      setEditingId(null)
      setDraft(null)
    }
  }

  const cancelEdit = () => {
    if (draft && !draft.item.trim()) {
      setItems((current) => current.filter((item) => item.id !== draft.id))
    }
    setEditingId(null)
    setDraft(null)
  }

  const exportPdf = async () => {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ])
    const doc = new jsPDF()
    doc.setTextColor(25, 83, 63)
    doc.setFontSize(18)
    doc.text('Bon de transfert', 14, 18)
    doc.setTextColor(60, 70, 64)
    doc.setFontSize(11)
    doc.text(`Date : ${date || '-'}`, 14, 27)
    doc.text(`Établissement : ${destination.trim() || '-'}`, 14, 34)
    autoTable(doc, {
      startY: 42,
      head: [['Article', 'Quantité']],
      body: items.map((item) => [item.item, String(item.quantity)]),
      styles: { fontSize: 10, cellPadding: 4 },
      headStyles: { fillColor: [25, 83, 63] },
      alternateRowStyles: { fillColor: [245, 248, 246] },
      columnStyles: { 1: { halign: 'center', cellWidth: 42 } },
    })
    doc.save(`transfert-${date || getToday()}.pdf`)
  }

  const exportExcel = () => {
    const rows = [
      ['Bon de transfert'],
      ['Date', date],
      ['Établissement', destination.trim()],
      [],
      ['Article', 'Quantité'],
      ...items.map((item) => [item.item, item.quantity]),
    ]
    const columnName = (index: number) => String.fromCharCode(65 + index)
    const sheetRows = rows.map((row, rowIndex) => {
      const cells = row.map((value, columnIndex) => {
        const reference = `${columnName(columnIndex)}${rowIndex + 1}`
        return typeof value === 'number'
          ? `<c r="${reference}"><v>${value}</v></c>`
          : `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
      }).join('')
      return `<row r="${rowIndex + 1}">${cells}</row>`
    }).join('')
    const files = {
      '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
      '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      'xl/workbook.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Transfert" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
      'xl/worksheets/sheet1.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData></worksheet>`),
    }
    const file = new Blob([zipSync(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const downloadUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `transfert-${date || getToday()}.xlsx`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div><strong>RestoStock</strong><span>Gestion des transferts</span></div>
        </div>
        <div className="header-actions">
          <button className="button button-secondary" type="button" onClick={exportPdf}><DownloadIcon /><span>Exporter PDF</span></button>
          <button className="button button-secondary" type="button" onClick={exportExcel}><DownloadIcon /><span>Exporter Excel</span></button>
          <button className="button button-primary" type="button" onClick={startAdd}><PlusIcon /><span>Ajouter un article</span></button>
        </div>
      </header>

      <section className="content">
        <div className="page-heading">
          <div><p className="eyebrow">GESTION DE STOCK</p><h1>Bon de transfert</h1></div>
          <div className="summary">
            <span>{items.length} {items.length > 1 ? 'articles' : 'article'}</span>
            <strong>{totalQuantity} <small>unités au total</small></strong>
          </div>
        </div>

        <section className="table-card">
          <div className="transfer-heading">
            <label className="transfer-field">
              <span>Date du transfert</span>
              <input aria-label="Date du transfert" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="destination-field">
              <span>Établissement</span>
              <input aria-label="Établissement" value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="Nom de l’établissement" />
            </label>
          </div>

          <div className="table-toolbar">
            <div><h2>Articles transférés</h2><p>{filteredItems.length} sur {items.length} articles</p></div>
            <label className="search"><SearchIcon /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un article..." /></label>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr><th>Article</th><th>Quantité</th><th className="actions-heading">Actions</th></tr></thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id} className={editingId === item.id ? 'editing-row' : ''}>
                    {editingId === item.id && draft ? (
                      <>
                        <td data-label="Article"><input className="cell-input" autoFocus value={draft.item} onChange={(event) => setDraft({ ...draft, item: event.target.value })} aria-label="Nom de l’article" /></td>
                        <td data-label="Quantité"><input className="cell-input number-input" type="number" min="0" step="1" value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: Math.max(0, Math.floor(Number(event.target.value))) })} aria-label="Quantité" /></td>
                        <td className="row-actions" data-label="Actions">
                          <button className="text-action save" type="button" onClick={saveDraft} disabled={!draft.item.trim()}>Enregistrer</button>
                          <button className="text-action cancel" type="button" onClick={cancelEdit}>Annuler</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td data-label="Article"><strong className="item-name">{item.item}</strong></td>
                        <td data-label="Quantité"><span className="quantity">{item.quantity}</span></td>
                        <td className="row-actions" data-label="Actions">
                          <button className="icon-button" type="button" onClick={() => startEdit(item)} aria-label={`Modifier ${item.item}`}><EditIcon /></button>
                          <button className="icon-button danger" type="button" onClick={() => deleteItem(item.id)} aria-label={`Supprimer ${item.item}`}><TrashIcon /></button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredItems.length === 0 && <div className="empty-state"><strong>Aucun article trouvé</strong><span>Essayez une autre recherche ou ajoutez un article.</span></div>}
          </div>
        </section>
        <p className="privacy-note">Les modifications sont enregistrées automatiquement sur cet appareil.</p>
      </section>
    </main>
  )
}

export default App
