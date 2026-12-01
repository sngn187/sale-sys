<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import Icon from './Icon.vue'
import OrderTable from './OrderTable.vue'
import RevenueChart from './RevenueChart.vue'
import {
  createWorkspace, dateKey, displayDate, inventoryAfter, money, ordersCsv, orderTotal,
  rankProducts, revenueSeries, shiftDate, statuses, storageKey, summarize,
} from './sales.js'
import './dashboard.css'

const navigation = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Products' },
  { id: 'customers', label: 'Customers' },
]
const subtitles = {
  overview: 'Track revenue, orders, and what’s selling in your store.',
  orders: 'Record sales, update order status, and export your orders.',
  products: 'Manage your catalog, pricing, and available stock.',
  customers: 'Manage customer details and see their purchase history.',
}
const rangeOptions = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 0, label: 'All time' },
]
const today = dateKey()
const pageSize = 10
const storageError = ref('')

function loadWorkspace() {
  const stored = localStorage.getItem(storageKey)
  if (stored !== null) return JSON.parse(stored)
  const initial = createWorkspace()
  localStorage.setItem(storageKey, JSON.stringify(initial))
  return initial
}

const workspace = ref(createWorkspace())
try {
  workspace.value = loadWorkspace()
} catch {
  storageError.value = 'Salesdesk couldn’t load browser storage. Changes require access to local storage.'
}

function readView() {
  const hash = window.location.hash.slice(1)
  return navigation.some((item) => item.id === hash) ? hash : 'overview'
}

const view = ref(readView())
const mobileOpen = ref(false)
const globalQuery = ref('')
const searchBox = ref(null)
const range = ref(30)
const orderRange = ref(0)
const orderQuery = ref('')
const statusFilter = ref('')
const productQuery = ref('')
const customerQuery = ref('')
const page = ref(1)
const dialog = ref(null)
const editor = ref(null)
const form = ref({})
const formError = ref('')
const confirming = ref(false)
const toast = ref('')
let toastTimer

const currentNav = computed(() => navigation.find((item) => item.id === view.value))
const sortedOrders = computed(() => [...workspace.value.orders]
  .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number))
const rangeStart = computed(() => range.value
  ? shiftDate(today, 1 - range.value)
  : sortedOrders.value.at(-1)?.date ?? today)
const currentOrders = computed(() => sortedOrders.value
  .filter((order) => order.date >= rangeStart.value && order.date <= today))
const currentStats = computed(() => summarize(currentOrders.value))
const previousStats = computed(() => {
  if (!range.value) return null
  const start = shiftDate(rangeStart.value, -range.value)
  return summarize(sortedOrders.value.filter((order) => order.date >= start && order.date < rangeStart.value))
})
const integer = new Intl.NumberFormat('en-US')
const metrics = [
  { key: 'revenue', label: 'Total revenue', icon: 'revenue', color: 'mint', format: money },
  { key: 'count', label: 'Total orders', icon: 'orders', color: 'blue', format: integer.format },
  { key: 'average', label: 'Avg. order value', icon: 'average', color: 'purple', format: money },
  { key: 'units', label: 'Units sold', icon: 'products', color: 'peach', format: integer.format },
]
const buckets = computed(() => revenueSeries(currentOrders.value, rangeStart.value, today))
const topProducts = computed(() => rankProducts(currentOrders.value).slice(0, 4))
const products = computed(() => [...workspace.value.products].sort((a, b) => a.name.localeCompare(b.name)))
const customers = computed(() => [...workspace.value.customers].sort((a, b) => a.name.localeCompare(b.name)))
const hasSamples = computed(() => Object.values(workspace.value).some((records) =>
  Array.isArray(records) && records.some((record) => record.sample)))
const stockCount = computed(() => products.value.filter((product) => product.stock <= 10).length)

function changeFor(key) {
  const previous = previousStats.value?.[key]
  if (!previous) return null
  return Math.round((currentStats.value[key] / previous - 1) * 1000) / 10
}

function matches(query, ...fields) {
  const term = query.trim().toLowerCase()
  return fields.some((field) => field.toLowerCase().includes(term))
}

const filteredOrders = computed(() => {
  const from = orderRange.value ? shiftDate(today, 1 - orderRange.value) : ''
  return sortedOrders.value.filter((order) =>
    order.date >= from && (!statusFilter.value || order.status === statusFilter.value) &&
    matches(orderQuery.value, `#SO-${order.number}`, order.customerName, ...order.items.map((item) => item.name)))
})
const filteredProducts = computed(() => products.value.filter((product) => matches(productQuery.value, product.name, product.sku)))
const filteredCustomers = computed(() => customers.value.filter((customer) =>
  matches(customerQuery.value, customer.name, customer.email, customer.phone)))
const pageCount = computed(() => Math.max(1, Math.ceil(filteredOrders.value.length / pageSize)))
const pagedOrders = computed(() => filteredOrders.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const customerTotals = computed(() => {
  const totals = new Map()
  for (const order of workspace.value.orders) {
    const record = totals.get(order.customerId) ?? { count: 0, paid: 0 }
    record.count++
    if (order.status === 'Paid') record.paid += orderTotal(order)
    totals.set(order.customerId, record)
  }
  return totals
})

watch([orderQuery, orderRange, statusFilter], () => { page.value = 1 })
watch(pageCount, (count) => { page.value = Math.min(page.value, count) })

function navigate(target) {
  if (target !== view.value) {
    window.location.hash = target
    view.value = target
    window.scrollTo(0, 0)
  }
  mobileOpen.value = false
}

function showOrders() {
  orderQuery.value = ''
  statusFilter.value = ''
  orderRange.value = range.value
  page.value = 1
  navigate('orders')
}

function searchOrders() {
  orderQuery.value = globalQuery.value
  orderRange.value = 0
  statusFilter.value = ''
  page.value = 1
  navigate('orders')
}

function handleHash() {
  view.value = readView()
  mobileOpen.value = false
}

function handleKeys(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !editor.value) {
    event.preventDefault()
    searchBox.value?.focus()
  }
}

function syncWorkspace(event) {
  if (event.key !== storageKey) return
  try {
    workspace.value = loadWorkspace()
    storageError.value = ''
  } catch {
    storageError.value = 'Salesdesk couldn’t read changes from browser storage.'
  }
}

onMounted(() => {
  window.addEventListener('hashchange', handleHash)
  window.addEventListener('keydown', handleKeys)
  window.addEventListener('storage', syncWorkspace)
})
onUnmounted(() => {
  window.removeEventListener('hashchange', handleHash)
  window.removeEventListener('keydown', handleKeys)
  window.removeEventListener('storage', syncWorkspace)
  clearTimeout(toastTimer)
})

function notify(message) {
  clearTimeout(toastTimer)
  toast.value = message
  toastTimer = setTimeout(() => { toast.value = '' }, 3600)
}

function commit(update) {
  let latest
  try {
    latest = loadWorkspace()
  } catch {
    throw new Error('Browser storage is unavailable. Your changes haven’t been saved.')
  }
  const updated = update(latest)
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated))
  } catch {
    throw new Error('Browser storage couldn’t save these changes. Free some space or check your browser settings.')
  }
  workspace.value = updated
  storageError.value = ''
}

const newLine = () => ({ key: crypto.randomUUID(), productId: '', quantity: 1 })
const editorTitle = computed(() => {
  if (editor.value?.type === 'workspace') return 'Workspace'
  const type = editor.value?.type
  return editor.value?.record ? `Edit ${type}` : `New ${type}`
})

function openEditor(type, record = null) {
  editor.value = { type, record }
  formError.value = ''
  confirming.value = false
  if (type === 'order') {
    form.value = {
      customerId: record?.customerId ?? '',
      date: record?.date ?? today,
      status: record?.status ?? 'Paid',
      notes: record?.notes ?? '',
      items: record?.items.map((item) => ({ ...item, key: crypto.randomUUID() })) ?? [newLine()],
    }
  } else if (type === 'product') {
    form.value = { name: record?.name ?? '', sku: record?.sku ?? '', price: record ? record.price / 100 : '', stock: record?.stock ?? 0 }
  } else if (type === 'customer') {
    form.value = { name: record?.name ?? '', email: record?.email ?? '', phone: record?.phone ?? '' }
  }
  if (!dialog.value.open) dialog.value.showModal()
  nextTick(() => dialog.value.querySelector('[data-autofocus]')?.focus())
}

function clearEditor() {
  editor.value = null
  formError.value = ''
  confirming.value = false
}

function linePrice(line) {
  const original = editor.value?.record?.items.find((item) => item.productId === line.productId)
  return original?.price ?? products.value.find((product) => product.id === line.productId)?.price ?? 0
}

const draftTotal = computed(() => editor.value?.type === 'order'
  ? form.value.items.reduce((sum, line) => sum + linePrice(line) * (Number(line.quantity) || 0), 0)
  : 0)

function saveOrder(data, existing) {
  const customer = data.customers.find((entry) => entry.id === form.value.customerId)
  if (!customer) throw new Error('Choose an existing customer.')
  const { date, status, notes, items } = form.value
  if (!date || date > dateKey() || !statuses.includes(status)) throw new Error('Choose a valid order date and status.')
  if (new Set(items.map((item) => item.productId)).size !== items.length) {
    throw new Error('Use one line per product and adjust its quantity.')
  }
  const lines = items.map((item) => {
    const product = data.products.find((entry) => entry.id === item.productId)
    if (!product) throw new Error('Choose a product for each line.')
    const quantity = Number(item.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999999) {
      throw new Error('Enter a whole-number quantity between 1 and 999,999.')
    }
    const original = existing?.items.find((entry) => entry.productId === product.id)
    return { productId: product.id, name: original?.name ?? product.name, price: original?.price ?? product.price, quantity }
  })
  const order = {
    id: existing?.id ?? crypto.randomUUID(),
    number: existing?.number ?? data.nextNumber,
    customerId: customer.id,
    customerName: existing?.customerId === customer.id ? existing.customerName : customer.name,
    date, status, notes: notes.trim(), items: lines,
  }
  if (!Number.isSafeInteger(orderTotal(order))) throw new Error('The order total exceeds the supported amount.')
  return {
    ...data,
    products: inventoryAfter(data.products, existing, order),
    orders: existing ? data.orders.map((entry) => entry.id === order.id ? order : entry) : [...data.orders, order],
    nextNumber: existing ? data.nextNumber : data.nextNumber + 1,
  }
}

function saveDirectoryRecord(data, type, existing) {
  const name = form.value.name.trim()
  if (!name) throw new Error('Enter a name.')
  const id = existing?.id ?? crypto.randomUUID()
  const collection = type === 'product' ? 'products' : 'customers'
  let record
  if (type === 'product') {
    const sku = form.value.sku.trim()
    const price = Math.round(Number(form.value.price) * 100)
    const stock = Number(form.value.stock)
    if (!sku) throw new Error('Enter a SKU.')
    if (data.products.some((product) => product.id !== id && product.sku.toLowerCase() === sku.toLowerCase())) {
      throw new Error('This SKU is already used by another product.')
    }
    if (form.value.price === '' || !Number.isSafeInteger(price) || price < 0 || price > 99999999 ||
      form.value.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 999999) {
      throw new Error('Enter a valid price and a whole-number stock count.')
    }
    record = { id, name, sku, price, stock }
  } else {
    const email = form.value.email.trim()
    if (email && data.customers.some((customer) => customer.id !== id && customer.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('This email is already used by another customer.')
    }
    record = { id, name, email, phone: form.value.phone.trim() }
  }
  return {
    ...data,
    [collection]: existing ? data[collection].map((entry) => entry.id === id ? record : entry) : [...data[collection], record],
  }
}

function saveRecord() {
  const { type, record } = editor.value
  try {
    commit((data) => {
      const existing = record && data[type + 's'].find((entry) => entry.id === record.id)
      if (record && JSON.stringify(existing) !== JSON.stringify(record)) {
        throw new Error('This record changed in another tab. Close and reopen it to see the latest version.')
      }
      return type === 'order' ? saveOrder(data, existing) : saveDirectoryRecord(data, type, existing)
    })
    dialog.value.close()
    notify(`${type[0].toUpperCase() + type.slice(1)} ${record ? 'updated' : 'created'}.`)
  } catch (error) {
    formError.value = error.message
  }
}

function deleteRecord() {
  const { type, record } = editor.value
  try {
    commit((data) => {
      const collection = type + 's'
      const existing = data[collection].find((entry) => entry.id === record.id)
      if (JSON.stringify(existing) !== JSON.stringify(record)) {
        throw new Error('This record changed in another tab. Close and reopen it to see the latest version.')
      }
      if (type === 'product' && data.orders.some((order) => order.items.some((item) => item.productId === record.id))) {
        throw new Error('This product appears in an order. Remove the product from that order before deleting it.')
      }
      if (type === 'customer' && data.orders.some((order) => order.customerId === record.id)) {
        throw new Error('This customer has orders. Reassign or delete those orders before deleting the customer.')
      }
      return {
        ...data,
        products: type === 'order' ? inventoryAfter(data.products, existing, null) : data.products,
        [collection]: data[collection].filter((entry) => entry.id !== record.id),
      }
    })
    dialog.value.close()
    notify(`${type[0].toUpperCase() + type.slice(1)} deleted.`)
  } catch (error) {
    formError.value = error.message
  }
}

function removeSamples() {
  try {
    commit((data) => {
      const orders = data.orders.filter((order) => !order.sample)
      const productIds = new Set(orders.flatMap((order) => order.items.map((item) => item.productId)))
      const customerIds = new Set(orders.map((order) => order.customerId))
      const retainedProducts = data.products.filter((product) => !product.sample || productIds.has(product.id))
      const products = data.orders.filter((order) => order.sample)
        .reduce((available, order) => inventoryAfter(available, order, null), retainedProducts)
        .map((product) => ({ ...product, sample: false }))
      const customers = data.customers.filter((customer) => !customer.sample || customerIds.has(customer.id))
        .map((customer) => ({ ...customer, sample: false }))
      return { ...data, orders, products, customers }
    })
    dialog.value.close()
    notify('Sample records removed.')
  } catch (error) {
    formError.value = error.message
  }
}

function exportOrders(orders) {
  const url = URL.createObjectURL(new Blob(['\ufeff', ordersCsv(orders)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `salesdesk-orders-${today}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  notify(`Exported ${orders.length} ${orders.length === 1 ? 'order' : 'orders'}.`)
}
</script>

<template>
  <div class="app-shell">
    <button v-if="mobileOpen" type="button" class="sidebar-backdrop" aria-label="Close navigation" @click="mobileOpen = false"></button>
    <aside class="sidebar" :class="{ 'sidebar-open': mobileOpen }">
      <a href="#overview" class="brand" @click.prevent="navigate('overview')">
        <span class="brand-mark"><Icon name="logo" :size="23" /></span>
        <span>Salesdesk<small>SALES WORKSPACE</small></span>
      </a>
      <nav class="navigation" aria-label="Main navigation">
        <span class="nav-label">WORKSPACE</span>
        <a v-for="item in navigation" :key="item.id" :href="'#' + item.id"
          :aria-current="view === item.id ? 'page' : undefined" @click.prevent="navigate(item.id)">
          <Icon :name="item.id" :size="19" />
          {{ item.label }}
        </a>
      </nav>
      <div class="sidebar-footer">
        <button class="workspace-button" type="button" @click="openEditor('workspace')">
          <span class="workspace-avatar">S</span>
          <span><strong>My workspace</strong><small>{{ hasSamples ? 'Includes sample data' : 'Local workspace' }}</small></span>
          <Icon name="settings" :size="17" />
        </button>
      </div>
    </aside>

    <div class="main-shell">
      <header class="topbar">
        <div class="breadcrumbs">
          <button type="button" class="icon-button mobile-menu" aria-label="Open navigation"
            :aria-expanded="mobileOpen" @click="mobileOpen = !mobileOpen"><Icon name="menu" /></button>
          <span>Workspace</span><Icon name="right" :size="13" /><strong>{{ currentNav.label }}</strong>
        </div>
        <form class="global-search" role="search" aria-label="Find an order" @submit.prevent="searchOrders">
          <button type="submit" aria-label="Search orders"><Icon name="search" :size="17" /></button>
          <input ref="searchBox" v-model="globalQuery" type="search" aria-label="Search all orders" placeholder="Search orders…" />
          <kbd>Ctrl K</kbd>
        </form>
      </header>

      <main class="main-content">
        <p v-if="storageError" class="error-banner" role="alert">{{ storageError }}</p>
        <div class="page-heading">
          <div>
            <div class="eyebrow"><span></span> SALES MANAGEMENT</div>
            <h1>{{ view === 'overview' ? 'Sales Dashboard' : currentNav.label }}</h1>
            <p>{{ subtitles[view] }}</p>
          </div>
          <div class="page-actions">
            <button v-if="view === 'overview' || view === 'orders'" type="button" class="button secondary"
              :disabled="!(view === 'overview' ? currentOrders : filteredOrders).length"
              @click="exportOrders(view === 'overview' ? currentOrders : filteredOrders)">
              <Icon name="download" :size="17" /> Export CSV
            </button>
            <button type="button" class="button primary"
              @click="openEditor(view === 'products' ? 'product' : view === 'customers' ? 'customer' : 'order')">
              <Icon name="plus" :size="19" />
              {{ view === 'products' ? 'New product' : view === 'customers' ? 'New customer' : 'New order' }}
            </button>
          </div>
        </div>

        <template v-if="view === 'overview'">
          <div class="section-heading">
            <div><h2>Performance</h2><p>{{ displayDate(rangeStart) }} – {{ displayDate(today, true) }}</p></div>
            <label class="select-control">
              <Icon name="calendar" :size="17" />
              <select v-model="range" aria-label="Performance date range">
                <option v-for="option in rangeOptions" :key="option.days" :value="option.days">{{ option.label }}</option>
              </select>
              <Icon name="chevron" :size="15" />
            </label>
          </div>

          <div class="metric-grid">
            <article v-for="metric in metrics" :key="metric.key" class="panel metric">
              <div class="metric-heading">
                <span>{{ metric.label }}</span>
                <span class="metric-icon" :class="metric.color"><Icon :name="metric.icon" :size="19" /></span>
              </div>
              <strong class="metric-value">{{ metric.format(currentStats[metric.key]) }}</strong>
              <div class="metric-footer">
                <span v-if="changeFor(metric.key) !== null" class="change" :class="{ negative: changeFor(metric.key) < 0 }">
                  <Icon :name="changeFor(metric.key) < 0 ? 'arrowDown' : 'arrowUp'" :size="13" />
                  {{ Math.abs(changeFor(metric.key)) }}%
                </span>
                <span>{{ !range ? 'All recorded sales' : changeFor(metric.key) === null ? 'No prior comparison' : 'vs. previous period' }}</span>
              </div>
            </article>
          </div>

          <div class="insight-grid">
            <section class="panel revenue-panel" aria-labelledby="revenue-title">
              <div class="panel-heading">
                <div><h2 id="revenue-title">Revenue over time</h2><p>Sales from paid orders in this period</p></div>
                <span class="legend"><i></i> Revenue</span>
              </div>
              <RevenueChart :buckets="buckets" />
            </section>
            <section class="panel ranking-panel" aria-labelledby="ranking-title">
              <div class="panel-heading">
                <div><h2 id="ranking-title">Best products</h2><p>Ranked by paid revenue</p></div>
                <span class="ranking-icon"><Icon name="products" :size="19" /></span>
              </div>
              <ol v-if="topProducts.length" class="ranking">
                <li v-for="(product, index) in topProducts" :key="product.id">
                  <div class="rank-row">
                    <span class="rank-number">{{ String(index + 1).padStart(2, '0') }}</span>
                    <span class="rank-name">{{ product.name }}</span>
                    <strong>{{ money(product.revenue) }}</strong>
                  </div>
                  <div class="rank-track"><span :style="{ width: (topProducts[0].revenue ? product.revenue / topProducts[0].revenue * 100 : 0) + '%' }"></span></div>
                </li>
              </ol>
              <p v-else class="ranking-empty">Paid orders will appear here.</p>
            </section>
          </div>

          <section class="panel table-panel">
            <div class="panel-heading">
              <div><h2>Recent orders</h2><p>The latest sales in this date range</p></div>
              <button type="button" class="button secondary compact" @click="showOrders">
                View orders <Icon name="arrowRight" :size="16" />
              </button>
            </div>
            <OrderTable :orders="currentOrders.slice(0, 5)" empty="Record an order or choose a different date range."
              @edit="openEditor('order', $event)" />
          </section>
        </template>

        <section v-else-if="view === 'orders'" class="panel table-panel">
          <div class="table-toolbar">
            <label class="field-search"><Icon name="search" :size="17" /><input v-model="orderQuery" type="search"
              placeholder="Search by order, customer, or product…" aria-label="Filter orders by search term" /></label>
            <label class="select-control">
              <Icon name="filter" :size="17" />
              <select v-model="statusFilter" aria-label="Order status">
                <option value="">All statuses</option>
                <option v-for="status in statuses" :key="status">{{ status }}</option>
              </select><Icon name="chevron" :size="15" />
            </label>
            <label class="select-control">
              <Icon name="calendar" :size="17" />
              <select v-model="orderRange" aria-label="Orders date range">
                <option v-for="option in rangeOptions" :key="option.days" :value="option.days">{{ option.label }}</option>
              </select><Icon name="chevron" :size="15" />
            </label>
          </div>
          <OrderTable :orders="pagedOrders" empty="Try changing your filters or create an order." @edit="openEditor('order', $event)" />
          <div v-if="filteredOrders.length" class="table-footer">
            <span>Showing {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, filteredOrders.length) }} of {{ filteredOrders.length }} orders</span>
            <div class="pagination">
              <button type="button" class="icon-button" aria-label="Previous page" :disabled="page === 1" @click="page--"><Icon name="left" :size="18" /></button>
              <span>{{ page }} / {{ pageCount }}</span>
              <button type="button" class="icon-button" aria-label="Next page" :disabled="page === pageCount" @click="page++"><Icon name="right" :size="18" /></button>
            </div>
          </div>
        </section>

        <section v-else-if="view === 'products'" class="panel table-panel">
          <div class="table-toolbar">
            <label class="field-search"><Icon name="search" :size="17" /><input v-model="productQuery" type="search"
              placeholder="Search by product or SKU…" aria-label="Search products" /></label>
            <span v-if="stockCount" class="badge pending">{{ stockCount }} low or out of stock</span>
          </div>
          <div v-if="filteredProducts.length" class="table-scroll">
            <table>
              <thead><tr><th scope="col">Product</th><th scope="col">SKU</th><th scope="col">Unit price</th>
                <th scope="col">Available stock</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
              <tbody>
                <tr v-for="product in filteredProducts" :key="product.id">
                  <td><button class="table-link" type="button" @click="openEditor('product', product)">{{ product.name }}</button></td>
                  <td class="muted">{{ product.sku }}</td>
                  <td class="amount">{{ money(product.price) }}</td>
                  <td><span class="badge" :class="product.stock === 0 ? 'cancelled' : product.stock <= 10 ? 'pending' : 'paid'">{{ product.stock }} in stock</span></td>
                  <td class="align-right action-cell"><button type="button" class="icon-button" :aria-label="'Edit ' + product.name"
                    @click="openEditor('product', product)"><Icon name="edit" :size="16" /></button></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty-state"><span class="empty-icon"><Icon name="products" :size="24" /></span>
            <strong>No products to show</strong><p>Try another search or add a product to your catalog.</p></div>
        </section>

        <section v-else class="panel table-panel">
          <div class="table-toolbar">
            <label class="field-search"><Icon name="search" :size="17" /><input v-model="customerQuery" type="search"
              placeholder="Search by name, email, or phone…" aria-label="Search customers" /></label>
          </div>
          <div v-if="filteredCustomers.length" class="table-scroll">
            <table>
              <thead><tr><th scope="col">Customer</th><th scope="col">Email</th><th scope="col">Phone</th>
                <th scope="col">Orders</th><th scope="col" class="align-right">Paid total</th>
                <th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
              <tbody>
                <tr v-for="customer in filteredCustomers" :key="customer.id">
                  <td><button class="table-link" type="button" @click="openEditor('customer', customer)">{{ customer.name }}</button></td>
                  <td class="muted">{{ customer.email || '—' }}</td>
                  <td class="muted">{{ customer.phone || '—' }}</td>
                  <td>{{ customerTotals.get(customer.id)?.count ?? 0 }}</td>
                  <td class="align-right amount">{{ money(customerTotals.get(customer.id)?.paid ?? 0) }}</td>
                  <td class="align-right action-cell"><button type="button" class="icon-button" :aria-label="'Edit ' + customer.name"
                    @click="openEditor('customer', customer)"><Icon name="edit" :size="16" /></button></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty-state"><span class="empty-icon"><Icon name="customers" :size="24" /></span>
            <strong>No customers to show</strong><p>Try another search or add a customer.</p></div>
        </section>
        <footer class="main-footer"><span>Salesdesk</span><span>All amounts in KHR</span></footer>
      </main>
    </div>

    <dialog ref="dialog" class="editor" aria-labelledby="editor-title" @close="clearEditor">
      <template v-if="editor">
        <div class="editor-heading">
          <div>
            <h2 id="editor-title">{{ editorTitle }}</h2>
            <p v-if="editor.type === 'order'">{{ editor.record ? '#SO-' + editor.record.number : 'Add a sale to your workspace.' }}</p>
            <p v-else-if="editor.type === 'workspace'">Records are saved in this browser.</p>
          </div>
          <button type="button" class="icon-button" aria-label="Close dialog" @click="dialog.close()"><Icon name="close" /></button>
        </div>
        <div v-if="editor.type === 'workspace'" class="editor-body">
          <p class="workspace-copy">Export your orders as CSV from Overview or Orders.</p>
          <div v-if="hasSamples" class="notice">
            <strong>Sample recorded</strong>
            <p>Remove sample orders and unused sample products and customers. Records you add or edit will be kept.</p>
            <button v-if="!confirming" type="button" class="button secondary" @click="confirming = true">Remove sample data</button>
            <button v-else type="button" class="button danger" @click="removeSamples">Confirm removal</button>
          </div>
          <p v-if="formError" role="alert" class="form-error">{{ formError }}</p>
        </div>
        <form v-else @submit.prevent="saveRecord">
          <div class="editor-body">
            <template v-if="editor.type === 'order'">
              <p v-if="!customers.length || !products.length" class="notice">
                Add at least one customer and one product before creating an order.
              </p>
              <label class="form-field">Customer
                <select v-model="form.customerId" required data-autofocus>
                  <option disabled value="">Select a customer</option>
                  <option v-for="customer in customers" :key="customer.id" :value="customer.id">{{ customer.name }}</option>
                </select>
              </label>
              <div class="form-grid">
                <label class="form-field">Order date <input v-model="form.date" type="date" :max="today" required /></label>
                <label class="form-field">Status
                  <select v-model="form.status"><option v-for="status in statuses" :key="status">{{ status }}</option></select>
                </label>
              </div>
              <div class="line-items">
                <div class="line-heading"><strong>Order items</strong>
                  <button type="button" class="button secondary compact" :disabled="form.items.length >= products.length"
                    @click="form.items.push(newLine())"><Icon name="plus" :size="15" /> Add item</button>
                </div>
                <div v-for="(line, index) in form.items" :key="line.key" class="line-row">
                  <label class="form-field">Product
                    <select v-model="line.productId" required :aria-label="'Product ' + (index + 1)">
                      <option disabled value="">Select a product</option>
                      <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }}</option>
                    </select>
                  </label>
                  <label class="form-field">Qty <input v-model.number="line.quantity" type="number" min="1" max="999999"
                    required :aria-label="'Quantity ' + (index + 1)" /></label>
                  <span class="line-total">{{ money(linePrice(line) * (Number(line.quantity) || 0)) }}</span>
                  <button type="button" class="icon-button" :disabled="form.items.length === 1" :aria-label="'Remove item ' + (index + 1)"
                    @click="form.items.splice(index, 1)"><Icon name="trash" :size="16" /></button>
                </div>
                <div class="draft-total"><span>Order total</span><strong>{{ money(draftTotal) }}</strong></div>
              </div>
              <label class="form-field">Notes <textarea v-model="form.notes" rows="2" maxlength="1000" placeholder="Optional order notes"></textarea></label>
            </template>
            <template v-else-if="editor.type === 'product'">
              <label class="form-field">Product name <input v-model="form.name" maxlength="100" required data-autofocus /></label>
              <label class="form-field">SKU <input v-model="form.sku" maxlength="40" required /></label>
              <div class="form-grid">
                <label class="form-field">Unit price (USD) <input v-model.number="form.price" type="number" step="0.01" min="0" max="999999.99" required /></label>
                <label class="form-field">Available stock <input v-model.number="form.stock" type="number" min="0" max="999999" required /></label>
              </div>
            </template>
            <template v-else>
              <label class="form-field">Full name <input v-model="form.name" maxlength="100" required data-autofocus /></label>
              <label class="form-field">Email <input v-model="form.email" type="email" maxlength="150" placeholder="Optional" /></label>
              <label class="form-field">Phone <input v-model="form.phone" type="tel" maxlength="40" placeholder="Optional" /></label>
            </template>
            <p v-if="formError" role="alert" class="form-error">{{ formError }}</p>
            <p v-if="confirming" class="notice">Delete this {{ editor.type }}? This action is permanent.</p>
          </div>
          <div class="editor-footer">
            <button v-if="editor.record && !confirming" type="button" class="delete-button" @click="confirming = true; formError = ''">
              <Icon name="trash" :size="16" /> Delete
            </button>
            <button v-if="confirming" type="button" class="button danger" @click="deleteRecord">Confirm delete</button>
            <div class="editor-actions">
              <button type="button" class="button secondary" @click="confirming ? (confirming = false, formError = '') : dialog.close()">Cancel</button>
              <button type="submit" class="button primary" :disabled="confirming || (editor.type === 'order' && (!customers.length || !products.length))">
                {{ editor.record ? 'Save changes' : 'Create ' + editor.type }}
              </button>
            </div>
          </div>
        </form>
      </template>
    </dialog>
    <div v-if="toast" class="toast" role="status"><Icon name="check" :size="19" /> {{ toast }}</div>
  </div>
</template>
