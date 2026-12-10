import React, { useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function AdminMarketplacePanel({ onNotice }) {
  const [sellers, setSellers] = useState([])
  const [commission, setCommission] = useState('5.00')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    const [sellerResult, settingsResult] = await Promise.all([
      supabase.from('seller_profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('platform_settings').select('commission_rate').eq('id', 1).single()
    ])
    if (sellerResult.error) onNotice('Não foi possível carregar os pedidos de lojas: ' + sellerResult.error.message)
    else setSellers(sellerResult.data || [])
    if (settingsResult.error) onNotice('Não foi possível ler a comissão: ' + settingsResult.error.message)
    else setCommission(String(settingsResult.data.commission_rate))
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const approve = async (seller, approved) => {
    const { data, error } = await supabase.from('seller_profiles').update({ approved }).eq('user_id', seller.user_id).select().single()
    if (error) onNotice('Não foi possível atualizar a loja: ' + error.message)
    else {
      setSellers(old => old.map(item => item.user_id === seller.user_id ? data : item))
      onNotice(approved ? 'Loja aprovada. O vendedor já pode publicar produtos.' : 'A aprovação da loja foi retirada.')
    }
  }

  const saveCommission = async e => {
    e.preventDefault()
    const rate = Number(commission)
    if (!Number.isFinite(rate) || rate < 0 || rate > 30) { onNotice('A comissão deve estar entre 0% e 30%.'); return }
    setSaving(true)
    const { error } = await supabase.from('platform_settings').update({ commission_rate: rate, updated_at: new Date().toISOString() }).eq('id', 1)
    if (error) onNotice('Não foi possível guardar a comissão: ' + error.message)
    else onNotice('Comissão da GaraShop atualizada para ' + rate + '%.')
    setSaving(false)
  }

  return <section className="marketplace-admin">
    <h3>Marketplace</h3>
    <form className="commission-form" onSubmit={saveCommission}>
      <label>Comissão da GaraShop (%)<input type="number" min="0" max="30" step="0.01" value={commission} onChange={e => setCommission(e.target.value)} /></label>
      <button className="primary" disabled={saving}>{saving ? 'A guardar...' : 'Guardar comissão'}</button>
      <small>Comissão configurada: {commission}% por venda. O cálculo e o registo por encomenda serão ligados na próxima etapa.</small>
    </form>
    <h4>Pedidos de abertura de loja</h4>
    {loading ? <p className="empty">A carregar...</p> : sellers.length === 0 ? <p className="empty">Ainda não existem pedidos de loja.</p> : sellers.map(seller => <article className="seller-request" key={seller.user_id}>
      <div><b>{seller.store_name}</b><small>{seller.description || 'Sem descrição'}</small><span>{seller.approved ? 'Aprovada' : 'Pendente'}</span></div>
      <div className="seller-request-actions">
        {!seller.approved ? <button type="button" onClick={() => approve(seller, true)}>Aprovar</button> : <button type="button" onClick={() => approve(seller, false)}>Suspender</button>}
      </div>
    </article>)}
  </section>
}
