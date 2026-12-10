import React, { useEffect, useState } from 'react'
import { supabase } from './supabase'

const categories = ['Eletrónica', 'Moda', 'Calçado', 'Acessórios', 'Casa', 'Beleza', 'Desporto']
const money = value => new Intl.NumberFormat('pt-AO').format(Number(value || 0)) + ' Kz'
const makeSlug = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default function VendorPanel({ session, onClose, onNotice, onProductsChange }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [storeName, setStoreName] = useState('')
  const [description, setDescription] = useState('')
  const [products, setProducts] = useState([])
  const [form, setForm] = useState({ name: '', price: '', category: 'Moda', description: '' })
  const [editingId, setEditingId] = useState(null)

  const load = async () => {
    if (!session?.user?.id) return
    setLoading(true)
    const { data, error } = await supabase.from('seller_profiles').select('*').eq('user_id', session.user.id).maybeSingle()
    if (error) {
      onNotice('Não foi possível consultar as lojas. Confirma se seller_profiles está disponível na API do Supabase.')
      setLoading(false)
      return
    }
    setProfile(data)
    if (data) {
      setStoreName(data.store_name || '')
      setDescription(data.description || '')
      if (data.approved) {
        const result = await supabase.from('products').select('*').eq('owner_id', session.user.id).order('created_at', { ascending: false })
        if (result.error) onNotice('A loja abriu, mas não foi possível carregar os produtos: ' + result.error.message)
        else setProducts(result.data || [])
      }
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [session?.user?.id])

  const createStore = async e => {
    e.preventDefault()
    const cleanName = storeName.trim()
    if (!cleanName) { onNotice('Escreve o nome da tua loja.'); return }
    setSaving(true)
    const baseSlug = makeSlug(cleanName) || 'loja'
    const slug = baseSlug + '-' + session.user.id.slice(0, 6)
    const { data, error } = await supabase.from('seller_profiles').insert({
      user_id: session.user.id,
      store_name: cleanName,
      store_slug: slug,
      description: description.trim(),
      approved: false
    }).select().single()
    if (error) onNotice(error.message || 'Não foi possível enviar o pedido da loja.')
    else {
      setProfile(data)
      onNotice('Pedido enviado! A tua loja aguarda aprovação do administrador.')
    }
    setSaving(false)
  }

  const saveStore = async e => {
    e.preventDefault()
    if (!profile || profile.approved) return
    setSaving(true)
    const { data, error } = await supabase.from('seller_profiles').update({
      store_name: storeName.trim(),
      description: description.trim()
    }).eq('user_id', session.user.id).select().single()
    if (error) onNotice(error.message || 'Não foi possível atualizar a loja.')
    else { setProfile(data); onNotice('Dados da loja atualizados.') }
    setSaving(false)
  }

  const resetForm = () => {
    setForm({ name: '', price: '', category: 'Moda', description: '' })
    setEditingId(null)
  }

  const saveProduct = async e => {
    e.preventDefault()
    if (!profile?.approved) return
    if (!form.name.trim() || Number(form.price) <= 0) { onNotice('Indica o nome e um preço válido.'); return }
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      category: form.category,
      description: form.description.trim(),
      emoji: '🛍️',
      owner_id: session.user.id
    }
    const result = editingId
      ? await supabase.from('products').update(payload).eq('id', editingId).eq('owner_id', session.user.id).select().single()
      : await supabase.from('products').insert(payload).select().single()
    if (result.error) onNotice(result.error.message || 'Não foi possível guardar o produto.')
    else {
      const next = editingId ? products.map(p => p.id === editingId ? result.data : p) : [result.data, ...products]
      setProducts(next)
      onProductsChange?.()
      onNotice(editingId ? 'Produto atualizado.' : 'Produto publicado na GaraShop.')
      resetForm()
    }
    setSaving(false)
  }

  const editProduct = product => {
    setForm({ name: product.name, price: String(product.price), category: product.category || 'Moda', description: product.description || '' })
    setEditingId(product.id)
  }

  const deleteProduct = async id => {
    if (!window.confirm('Eliminar este produto da tua loja?')) return
    const { error } = await supabase.from('products').delete().eq('id', id).eq('owner_id', session.user.id)
    if (error) onNotice(error.message || 'Não foi possível eliminar o produto.')
    else {
      const next = products.filter(p => p.id !== id)
      setProducts(next)
      onProductsChange?.()
      onNotice('Produto eliminado.')
      if (editingId === id) resetForm()
    }
  }

  return <div className="overlay" onClick={onClose}>
    <aside className="drawer vendor-panel" onClick={e => e.stopPropagation()}>
      <div className="drawer-head"><h2>Minha loja</h2><button onClick={onClose}>×</button></div>
      {loading ? <p className="empty">A carregar a tua loja...</p> : !profile ? <>
        <p className="auth-intro">Cria a tua loja independente dentro da GaraShop. O administrador irá analisar o pedido antes de poderes publicar produtos.</p>
        <form className="checkout-form" onSubmit={createStore}>
          <label>Nome da loja<input required maxLength="60" value={storeName} onChange={e => setStoreName(e.target.value)} placeholder="Ex.: Loja do Gara" /></label>
          <label>Descrição da loja<textarea maxLength="300" value={description} onChange={e => setDescription(e.target.value)} placeholder="O que vendes nesta loja?" /></label>
          <button className="primary full" disabled={saving}>{saving ? 'A enviar...' : 'Solicitar abertura da loja'}</button>
        </form>
      </> : <>
        <div className="seller-status">
          <b>{profile.store_name}</b>
          <span className={profile.approved ? 'approved' : 'pending'}>{profile.approved ? 'Loja aprovada' : 'A aguardar aprovação'}</span>
          <small>{profile.approved ? 'Já podes gerir os teus produtos.' : 'O administrador precisa aprovar a loja antes de poderes vender.'}</small>
        </div>
        {!profile.approved ? <form className="checkout-form" onSubmit={saveStore}>
          <label>Nome da loja<input required maxLength="60" value={storeName} onChange={e => setStoreName(e.target.value)} /></label>
          <label>Descrição<textarea maxLength="300" value={description} onChange={e => setDescription(e.target.value)} /></label>
          <button className="primary full" disabled={saving}>{saving ? 'A guardar...' : 'Guardar dados da loja'}</button>
        </form> : <>
          <h3>{editingId ? 'Editar produto' : 'Adicionar produto'}</h3>
          <form className="checkout-form" onSubmit={saveProduct}>
            <label>Nome do produto<input required maxLength="100" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <label>Preço em Kz<input required type="number" min="1" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
            <label>Categoria<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Descrição<textarea maxLength="300" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
            <button className="primary full" disabled={saving}>{saving ? 'A guardar...' : editingId ? 'Guardar alterações' : 'Publicar produto'}</button>
            {editingId && <button type="button" className="full" onClick={resetForm}>Cancelar edição</button>}
          </form>
          <h3 className="inventory-title">Os meus produtos ({products.length})</h3>
          {products.length === 0 && <p className="empty">Ainda não tens produtos publicados.</p>}
          {products.map(p => <div className="inventory-row" key={p.id}>
            <span>{p.name}<small>{money(p.price)}</small></span>
            <div className="inventory-actions"><button type="button" onClick={() => editProduct(p)}>Editar</button><button type="button" onClick={() => deleteProduct(p.id)}>Eliminar</button></div>
          </div>)}
        </>}
      </>}
    </aside>
  </div>
}
