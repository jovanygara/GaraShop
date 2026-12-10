import React, { useEffect, useState } from 'react'
import { supabase } from './supabase'

const money = value => new Intl.NumberFormat('pt-AO').format(Number(value || 0)) + ' Kz'

export default function OrdersPanel({ onNotice }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  const loadOrders = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100)
    if (error) onNotice('Não foi possível carregar as encomendas: ' + error.message)
    else setOrders(data || [])
    setLoading(false)
  }

  useEffect(() => { loadOrders() }, [])

  const updateStatus = async (order, status) => {
    setBusyId(order.id)
    const { data, error } = await supabase.from('orders').update({ status }).eq('id', order.id).select().single()
    if (error) onNotice('Não foi possível atualizar a encomenda: ' + error.message)
    else {
      setOrders(old => old.map(item => item.id === order.id ? data : item))
      onNotice('Estado da encomenda atualizado.')
    }
    setBusyId(null)
  }

  return <section className="orders-panel">
    <div className="orders-heading"><h3>Encomendas recebidas</h3><button type="button" onClick={loadOrders}>Atualizar</button></div>
    {loading ? <p className="empty">A carregar encomendas...</p> : orders.length === 0 ? <p className="empty">Ainda não existem encomendas registadas.</p> : orders.map(order => (
      <article className="order-card" key={order.id}>
        <div className="order-top"><b>Pedido #{String(order.id).slice(0, 8).toUpperCase()}</b><span>{new Date(order.created_at).toLocaleString('pt-AO')}</span></div>
        <p><b>Cliente:</b> {order.customer_name} · {order.customer_phone}</p>
        <p><b>Entrega:</b> {order.delivery_method} — {order.delivery_address || 'A combinar'}</p>
        <p><b>Pagamento:</b> {order.payment_method}</p>
        <div className="order-items">{(Array.isArray(order.items) ? order.items : []).map((item, index) => <div key={index}><span>{item.name} × {item.qty}</span><b>{money(item.line_total)}</b></div>)}</div>
        <div className="order-total"><span>Total: {money(order.total)}</span><b>Comissão ({order.commission_rate}%): {money(order.commission_amount)}</b></div>
        <label className="order-status">Estado
          <select value={order.status} disabled={busyId === order.id} onChange={e => updateStatus(order, e.target.value)}>
            <option>Recebida</option><option>Em preparação</option><option>Enviada</option><option>Concluída</option><option>Cancelada</option>
          </select>
        </label>
      </article>
    ))}
  </section>
}
