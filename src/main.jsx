import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase, supabaseConfigured } from './supabase'
import VendorPanel from './VendorPanel'
import AdminMarketplacePanel from './AdminMarketplacePanel'
import OrdersPanel from './OrdersPanel'
import './styles.css'

const initialProducts = [
  { id: 1, name: 'T-shirt básica', category: 'Moda', price: 8500, emoji: '👕', description: 'Confortável para o dia a dia.' },
  { id: 2, name: 'Ténis urbano', category: 'Calçado', price: 24500, emoji: '👟', description: 'Estilo e conforto em cada passo.' },
  { id: 3, name: 'Relógio clássico', category: 'Acessórios', price: 18000, emoji: '⌚', description: 'Um toque elegante para qualquer ocasião.' },
  { id: 4, name: 'Mochila diária', category: 'Acessórios', price: 12500, emoji: '🎒', description: 'Espaço para acompanhar a sua rotina.' },
  { id: 5, name: 'Auscultadores Bluetooth', category: 'Eletrónica', price: 22000, emoji: '🎧', description: 'Som sem fios para música e chamadas.' },
  { id: 6, name: 'Candeeiro de mesa', category: 'Casa', price: 14500, emoji: '💡', description: 'Iluminação prática para o seu espaço.' },
  { id: 7, name: 'Kit de cuidados pessoais', category: 'Beleza', price: 11000, emoji: '🧴', description: 'Cuidados essenciais para todos os dias.' },
  { id: 8, name: 'Bola de futebol', category: 'Desporto', price: 9500, emoji: '⚽', description: 'Para treinos e momentos de lazer.' },
]
const money = value => new Intl.NumberFormat('pt-AO').format(value) + ' Kz'
const DEFAULT_THEME = { primary: '#155fc0', background: '#f5f8fc', surface: '#ffffff', text: '#172b4d', soft: '#eaf2ff' }
const DEFAULT_FEATURES = { hero: true, benefits: true, products: true, about: true, cart: true, accounts: true, vendor_area: true }

function App() {
  const [session, setSession] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authData, setAuthData] = useState({ name: '', phone: '', email: '', password: '' })
  const [authBusy, setAuthBusy] = useState(false)
  const [products, setProducts] = useState(() => { try { return JSON.parse(localStorage.getItem('garashop_products')) || initialProducts } catch { return initialProducts } })
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('garashop_cart')) || [] } catch { return [] } })
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Todas')
  const [showCart, setShowCart] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [showVendor, setShowVendor] = useState(false)
  const [productsRefresh, setProductsRefresh] = useState(0)
  const [notice, setNotice] = useState('')
  const [platformSettings, setPlatformSettings] = useState({ theme_config: DEFAULT_THEME, feature_config: DEFAULT_FEATURES })
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [recoveryBusy, setRecoveryBusy] = useState(false)
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', payment: 'Multicaixa Express', delivery: 'Entrega ao domicílio' })
  const [newProduct, setNewProduct] = useState({ name: '', price: '', category: 'Moda', description: '' })
  const [editingId, setEditingId] = useState(null)
  const isAdmin = ['jovanygara@gmail.com', 'garavibesdigital@gmail.com'].includes(session?.user?.email?.toLowerCase())
  const features = { ...DEFAULT_FEATURES, ...(platformSettings.feature_config || {}) }
  const theme = { ...DEFAULT_THEME, ...(platformSettings.theme_config || {}) }
  useEffect(() => { localStorage.setItem('garashop_products', JSON.stringify(products)) }, [products])
  useEffect(() => {
    if (!supabaseConfigured || !supabase) return
    let active = true
    const loadProducts = async () => {
      const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false })
      if (!active) return
      if (error) { setNotice('Não foi possível carregar os produtos da base de dados. Confirma a tabela products no Supabase.'); return }
      if (data.length === 0 && session?.user?.email?.toLowerCase() !== 'jovanygara@gmail.com') return
      if (data.length === 0 && session?.user?.email?.toLowerCase() === 'jovanygara@gmail.com') {
        let legacy = initialProducts
        try { legacy = JSON.parse(localStorage.getItem('garashop_products')) || initialProducts } catch {}
        const rows = legacy.map(({ name, category, price, emoji, description }) => ({ name, category, price: Number(price), emoji: emoji || '🛍️', description: description || '' }))
        const { error: insertError } = await supabase.from('products').insert(rows)
        if (insertError) { setNotice('A tabela existe, mas não foi possível importar os produtos. Verifica as permissões.'); return }
        const { data: refreshed, error: refreshError } = await supabase.from('products').select('*').order('created_at', { ascending: false })
        if (!refreshError && active) setProducts(refreshed || [])
        return
      }
      setProducts(data || [])
    }
    loadProducts()
    return () => { active = false }
  }, [session, productsRefresh])
  useEffect(() => { localStorage.setItem('garashop_cart', JSON.stringify(cart)) }, [cart])
  useEffect(() => {
    if (!supabaseConfigured || !supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
    })
    return () => listener.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!supabaseConfigured || !supabase) return
    let active = true
    supabase.from('platform_settings').select('theme_config,feature_config').eq('id', 1).single().then(({ data, error }) => {
      if (!active || error || !data) return
      setPlatformSettings({ theme_config: { ...DEFAULT_THEME, ...(data.theme_config || {}) }, feature_config: { ...DEFAULT_FEATURES, ...(data.feature_config || {}) } })
    })
    return () => { active = false }
  }, [])
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--gs-dynamic-primary', theme.primary)
    root.style.setProperty('--gs-dynamic-bg', theme.background)
    root.style.setProperty('--gs-dynamic-surface', theme.surface)
    root.style.setProperty('--gs-dynamic-text', theme.text)
    root.style.setProperty('--gs-dynamic-soft', theme.soft)
  }, [theme.primary, theme.background, theme.surface, theme.text, theme.soft])

  const categories = ['Todas', 'Eletrónica', 'Moda', 'Calçado', 'Acessórios', 'Casa', 'Beleza', 'Desporto']
  const filtered = useMemo(() => products.filter(p => (category === 'Todas' || p.category === category) && p.name.toLowerCase().includes(search.toLowerCase())), [products, category, search])
  const count = cart.reduce((sum, item) => sum + item.qty, 0)
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const add = product => { setCart(old => { const found = old.find(i => i.id === product.id); return found ? old.map(i => i.id === product.id ? { ...i, qty: i.qty + 1 } : i) : [...old, { ...product, qty: 1 }] }); setNotice('Produto adicionado ao carrinho!') }
  const changeQty = (id, delta) => setCart(old => old.map(i => i.id === id ? { ...i, qty: i.qty + delta } : i).filter(i => i.qty > 0))
  const checkout = async () => {
    if (!customer.name.trim() || !customer.phone.trim()) { setNotice('Preencha o nome e o telefone para continuar.'); return }
    if (!cart.length) { setNotice('O carrinho está vazio.'); return }
    if (!supabaseConfigured || !supabase) { setNotice('Não foi possível registar a encomenda. Tenta novamente mais tarde.'); return }
    const whatsappWindow = window.open('', '_blank')
    const items = cart.map(i => ({
      product_id: i.id,
      seller_id: i.owner_id || null,
      name: i.name,
      qty: i.qty,
      unit_price: Number(i.price),
      line_total: Number(i.price) * i.qty
    }))
    const orderTotal = items.reduce((sum, item) => sum + item.line_total, 0)
    try {
      const { data: settings, error: settingsError } = await supabase.from('platform_settings').select('commission_rate').eq('id', 1).single()
      if (settingsError) throw settingsError
      const rate = Number(settings.commission_rate || 0)
      const { error: orderError } = await supabase.from('orders').insert({
        user_id: session?.user?.id || null,
        customer_name: customer.name.trim(),
        customer_phone: customer.phone.trim(),
        delivery_address: customer.address.trim(),
        payment_method: customer.payment,
        delivery_method: customer.delivery,
        items,
        total: orderTotal,
        commission_rate: rate,
        commission_amount: Number((orderTotal * rate / 100).toFixed(2))
      })
      if (orderError) throw orderError
      const lines = cart.map(i => '• ' + i.name + ' x' + i.qty + ' — ' + money(i.price * i.qty)).join('\n')
      const msg = 'Olá! Quero fazer uma encomenda na GaraShop.\n\n' + lines + '\nTotal: ' + money(orderTotal) + '\nCliente: ' + customer.name + '\nTelefone: ' + customer.phone + '\nEndereço: ' + (customer.address || 'A combinar') + '\nPagamento: ' + customer.payment + '\nEntrega: ' + customer.delivery
      const whatsappUrl = 'https://wa.me/244945933102?text=' + encodeURIComponent(msg)
      if (whatsappWindow) whatsappWindow.location.href = whatsappUrl
      else window.location.href = whatsappUrl
      setNotice('Encomenda registada com sucesso! A abrir o WhatsApp...')
    } catch (error) {
      if (whatsappWindow) whatsappWindow.close()
      setNotice('A encomenda não foi registada: ' + (error.message || 'erro desconhecido') + '. Tenta novamente.')
    }
  }
  const normalizeAngolaPhone = value => {
    const cleaned = value.trim().replace(/[\s().-]/g, '')
    if (cleaned.startsWith('+')) return cleaned
    if (cleaned.startsWith('244')) return '+' + cleaned
    if (/^9\d{8}$/.test(cleaned)) return '+244' + cleaned
    return cleaned
  }
  const submitAuth = async e => {
    e.preventDefault()
    if (!supabaseConfigured || !supabase) { setNotice('A ligação à autenticação ainda não está configurada.'); return }
    setAuthBusy(true)
    try {
      if (authMode === 'register') {
        const email = authData.email.trim().toLowerCase()
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Introduz um endereço de e-mail válido.')
        const { data, error } = await supabase.auth.signUp({
          email,
          password: authData.password,
          options: { data: { full_name: authData.name.trim() } }
        })
        if (error) throw error
        if (data.session) {
          setNotice('Conta criada com sucesso! Já podes entrar com o teu e-mail.')
          setShowAuth(false)
        } else {
          setNotice('Conta criada. Verifica a tua caixa de entrada para confirmar o e-mail antes de entrar.')
          setAuthMode('login')
        }
      } else {
        const identifier = authData.email.trim()
        const credentials = identifier.includes('@')
          ? { email: identifier, password: authData.password }
          : { phone: normalizeAngolaPhone(identifier), password: authData.password }
        const { error } = await supabase.auth.signInWithPassword(credentials)
        if (error) throw error
        setNotice('Sessão iniciada com sucesso!')
        setShowAuth(false)
      }
    } catch (error) {
      setNotice(error.message || 'Não foi possível concluir a operação.')
    } finally {
      setAuthBusy(false)
    }
  }
  const recoverPassword = async () => {
    if (!supabase || !authData.email.trim()) { setNotice('Escreve primeiro o teu e-mail.'); return }
    setAuthBusy(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(authData.email.trim(), { redirectTo: window.location.origin })
      if (error) throw error
      setNotice('Enviámos um link de recuperação para o teu e-mail.')
    } catch (error) {
      setNotice(error.message || 'Não foi possível enviar o link.')
    } finally {
      setAuthBusy(false)
    }
  }
  const saveRecoveredPassword = async e => {
    e.preventDefault()
    if (recoveryPassword.length < 8) { setNotice('A nova palavra-passe deve ter pelo menos 8 caracteres.'); return }
    setRecoveryBusy(true)
    const { error } = await supabase.auth.updateUser({ password: recoveryPassword })
    if (error) setNotice('Não foi possível atualizar a palavra-passe: ' + error.message)
    else { setRecoveryMode(false); setRecoveryPassword(''); setNotice('Palavra-passe atualizada. Já podes entrar na área administrativa da GARA CENTRAL com esta nova palavra-passe da GaraShop.') }
    setRecoveryBusy(false)
  }
  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) setNotice(error.message)
    else setNotice('Sessão terminada.')
  }
  const resetProductForm = () => { setNewProduct({ name: '', price: '', category: 'Moda', description: '' }); setEditingId(null) }
  const startEditProduct = product => { setNewProduct({ name: product.name, price: String(product.price), category: product.category, description: product.description || '' }); setEditingId(product.id) }
  const deleteProduct = async id => {
    if (!isAdmin) { setNotice('Só o administrador pode gerir produtos.'); return }
    if (!window.confirm('Tens a certeza de que queres eliminar este produto?')) return
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) { setNotice(error.message || 'Não foi possível eliminar o produto.'); return }
    setProducts(old => old.filter(p => p.id !== id)); setCart(old => old.filter(item => item.id !== id)); if (editingId === id) resetProductForm(); setNotice('Produto eliminado da loja.')
  }
  const saveProduct = async e => {
    e.preventDefault()
    if (!isAdmin) { setNotice('Só o administrador pode gerir produtos.'); return }
    if (!newProduct.name.trim() || Number(newProduct.price) <= 0) { setNotice('Preenche o nome e um preço válido.'); return }
    const payload = { name: newProduct.name.trim(), category: newProduct.category, price: Number(newProduct.price), emoji: '🛍️', description: newProduct.description || '' }
    const result = editingId !== null
      ? await supabase.from('products').update(payload).eq('id', editingId).select().single()
      : await supabase.from('products').insert(payload).select().single()
    if (result.error) { setNotice(result.error.message || 'Não foi possível guardar o produto.'); return }
    if (editingId !== null) setProducts(old => old.map(p => p.id === editingId ? result.data : p))
    else setProducts(old => [result.data, ...old])
    setNotice(editingId !== null ? 'Produto atualizado e guardado na base de dados.' : 'Produto guardado na base de dados.')
    resetProductForm()
  }

  return <div className="app">
    <header className="topbar"><a className="brand" href="#inicio"><span className="brand-mark">G</span><span>Gara<span>Shop</span><small>A SUA LOJA ONLINE</small></span></a><nav><a href="#inicio">Início</a><a href="#produtos">Produtos</a><a href="#sobre">Sobre</a></nav><div className="actions"><div className="account-actions"><button className="admin-link" onClick={() => { if (isAdmin) setShowAdmin(!showAdmin); else { setAuthMode('login'); setShowAuth(true); setNotice('Entra com a conta administradora para gerir a loja.') } }}>Gestão</button>{features.vendor_area && session && !isAdmin && <button className="admin-link" onClick={() => setShowVendor(true)}>Minha loja</button>}{session ? <>{features.accounts && <button className="account-login-button" onClick={() => setShowAuth(true)}>{session.user.user_metadata?.full_name || 'Minha conta'}</button>}<button className="admin-link" onClick={signOut}>Sair</button></> : features.accounts && <button className="account-login-button" onClick={() => { setAuthMode('login'); setShowAuth(true) }}>Entrar / Criar conta</button>}</div></div></header>
    <main id="inicio">
    {features.hero && <section className="hero"><div className="hero-copy"><span className="eyebrow">BEM-VINDO À GARASHOP</span><h1>Comprar bem.<br/><em>Viver melhor.</em></h1><p>Encontre os seus produtos favoritos num só lugar. Uma experiência de compra simples, rápida e segura.</p><a className="primary" href="#produtos">Explorar produtos <span>→</span></a>{features.cart && <button className="hero-cart-button" onClick={() => setShowCart(true)}>🛒 Ver carrinho <b>{count}</b></button>}<div className="hero-points"><span>✓ Compra simples</span><span>✓ Atendimento WhatsApp</span></div></div><div className="hero-art"><div className="orb orb-one"></div><div className="orb orb-two"></div><div className="bag">G<span>SHOP</span></div><div className="floating f1">✦ Qualidade</div><div className="floating f2">Entrega disponível</div></div></section>}
    {features.benefits && <section className="benefits"><div><strong>🚚</strong><span><b>Entrega flexível</b><small>Em casa ou levantamento</small></span></div><div><strong>💳</strong><span><b>Várias formas de pagar</b><small>Transferência e Express</small></span></div><div><strong>💬</strong><span><b>Atendimento direto</b><small>Fale connosco pelo WhatsApp</small></span></div></section>}
    {features.products && <section className="products-section" id="produtos"><div className="section-head"><div><span className="eyebrow">ESCOLHA O QUE PRECISA</span><h2>Produtos em destaque</h2><p>Descubra a nossa seleção.</p></div><label className="search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar produto..."/></label></div><div className="filters">{categories.map(c => <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><div className="product-grid">{filtered.map(p => <article className="product-card" key={p.id}><div className="product-image"><span>{p.emoji}</span><small>{p.category}</small></div><div className="product-info"><h3>{p.name}</h3><p>{p.description}</p><div className="product-bottom"><strong>{money(p.price)}</strong>{features.cart && <button onClick={() => add(p)}>+ Adicionar</button>}</div></div></article>)}</div>{filtered.length === 0 && <p className="empty">Não encontrámos produtos com essa pesquisa.</p>}</section>}
    {features.about && <section className="about" id="sobre"><div><span className="eyebrow">GARASHOP</span><h2>A sua próxima compra começa aqui.</h2></div><p>Uma loja online pensada para aproximar bons produtos de bons clientes. Faça o seu pedido e confirme os detalhes com a nossa equipa pelo WhatsApp.</p></section>}
  </main>
    <footer><a className="brand" href="#inicio"><span className="brand-mark">G</span><span>Gara<span>Shop</span><small>A SUA LOJA ONLINE</small></span></a><small>© {new Date().getFullYear()} GaraShop. Todos os direitos reservados.</small></footer>
    {notice && <div className="toast" onClick={() => setNotice('')}>{notice} <b>×</b></div>}
    {recoveryMode && <div className="overlay"><aside className="drawer auth-panel"><div className="drawer-head"><h2>Nova palavra-passe</h2></div><p className="auth-intro">Cria uma nova palavra-passe para a conta administradora da GaraShop.</p><form className="checkout-form" onSubmit={saveRecoveredPassword}><input type="password" minLength="8" required placeholder="Nova palavra-passe (mínimo 8 caracteres)" value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)}/><button className="primary full" disabled={recoveryBusy}>{recoveryBusy?'A guardar...':'Guardar nova palavra-passe'}</button></form></aside></div>}
    {showAuth && <div className="overlay" onClick={() => setShowAuth(false)}><aside className="drawer auth-panel" onClick={e => e.stopPropagation()}><div className="drawer-head"><h2>{authMode === 'register' ? 'Criar conta' : 'Entrar na GaraShop'}</h2><button onClick={() => setShowAuth(false)}>×</button></div><p className="auth-intro">{authMode === 'register' ? 'Cria a tua conta com o teu e-mail e palavra-passe.' : 'Entra com o e-mail ou telefone da tua conta.'}</p><form className="checkout-form" onSubmit={submitAuth}>{authMode === 'register' && <><input required placeholder="Nome completo" value={authData.name} onChange={e => setAuthData({...authData,name:e.target.value})}/><input required type="email" inputMode="email" placeholder="E-mail" value={authData.email} onChange={e => setAuthData({...authData,email:e.target.value})}/></>}{authMode === 'login' && <input required type="text" inputMode="email" placeholder="E-mail ou telefone da conta" value={authData.email} onChange={e => setAuthData({...authData,email:e.target.value})}/>}<input required minLength="6" type="password" placeholder="Palavra-passe (mínimo 6 caracteres)" value={authData.password} onChange={e => setAuthData({...authData,password:e.target.value})}/><button className="primary full" disabled={authBusy}>{authBusy ? 'Aguarda...' : authMode === 'register' ? 'Criar conta' : 'Entrar'}</button></form>{authMode === 'login' && <button className="auth-link" onClick={recoverPassword} disabled={authBusy}>Esqueci-me da palavra-passe</button>}<p className="auth-switch">{authMode === 'register' ? 'Já tens conta?' : 'Ainda não tens conta?'} <button onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}>{authMode === 'register' ? 'Entrar' : 'Criar conta'}</button></p></aside></div>}
    {features.cart && showCart && <div className="overlay" onClick={() => setShowCart(false)}><aside className="drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><h2>O seu carrinho</h2><button onClick={() => setShowCart(false)}>×</button></div>{cart.length === 0 ? <p className="empty">Ainda não adicionou produtos.</p> : <>{cart.map(i => <div className="cart-row" key={i.id}><span className="mini-emoji">{i.emoji}</span><div className="cart-details"><b>{i.name}</b><small>{money(i.price)}</small><div className="qty"><button onClick={() => changeQty(i.id, -1)}>−</button><span>{i.qty}</span><button onClick={() => changeQty(i.id, 1)}>+</button></div></div><strong>{money(i.price * i.qty)}</strong></div>)}<div className="total"><span>Total</span><b>{money(total)}</b></div><div className="checkout-form"><h3>Dados para a encomenda</h3><input placeholder="Nome completo *" value={customer.name} onChange={e => setCustomer({...customer, name:e.target.value})}/><input placeholder="Telefone *" value={customer.phone} onChange={e => setCustomer({...customer, phone:e.target.value})}/><input placeholder="Endereço (se entrega ao domicílio)" value={customer.address} onChange={e => setCustomer({...customer, address:e.target.value})}/><label>Pagamento<select value={customer.payment} onChange={e => setCustomer({...customer, payment:e.target.value})}><option>Multicaixa Express</option><option>Transferência bancária</option><option>Pagamento na entrega</option></select></label><label>Entrega<select value={customer.delivery} onChange={e => setCustomer({...customer, delivery:e.target.value})}><option>Entrega ao domicílio</option><option>Levantamento na loja</option></select></label><button className="primary full" onClick={checkout}>Finalizar pelo WhatsApp →</button></div></>}</aside></div>}
    {features.vendor_area && showVendor && session && <VendorPanel session={session} onClose={() => setShowVendor(false)} onNotice={setNotice} onProductsChange={() => setProductsRefresh(v => v + 1)} />}
    {showAdmin && isAdmin && <div className="overlay" onClick={() => setShowAdmin(false)}><aside className="drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><h2>Gestão da loja</h2><button onClick={() => setShowAdmin(false)}>×</button></div><p className="admin-warning">Produtos guardados na base de dados da GaraShop. A gestão está disponível apenas para a conta administradora.</p><AdminMarketplacePanel onNotice={setNotice} /><OrdersPanel onNotice={setNotice} /><h3>{editingId !== null ? "Editar produto" : "Adicionar produto"}</h3><form className="checkout-form" onSubmit={saveProduct}><input placeholder="Nome do produto" value={newProduct.name} onChange={e => setNewProduct({...newProduct,name:e.target.value})}/><input type="number" min="1" placeholder="Preço em Kz" value={newProduct.price} onChange={e => setNewProduct({...newProduct,price:e.target.value})}/><select value={newProduct.category} onChange={e => setNewProduct({...newProduct,category:e.target.value})}><option>Eletrónica</option><option>Moda</option><option>Calçado</option><option>Acessórios</option><option>Casa</option><option>Beleza</option><option>Desporto</option></select><input placeholder="Descrição" value={newProduct.description} onChange={e => setNewProduct({...newProduct,description:e.target.value})}/><button className="primary full">{editingId !== null ? "Guardar alterações" : "Adicionar produto"}</button>{editingId !== null && <button type="button" className="full" onClick={resetProductForm}>Cancelar edição</button>}</form><h3 className="inventory-title">Produtos ({products.length})</h3>{products.map(p => <div className="inventory-row" key={p.id}><span>{p.emoji} {p.name} <small>{money(p.price)}</small></span><div className="inventory-actions"><button type="button" onClick={() => startEditProduct(p)}>Editar</button><button type="button" onClick={() => deleteProduct(p.id)}>Eliminar</button></div></div>)}</aside></div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App />)
