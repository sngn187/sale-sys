<script setup>
import Icon from './Icon.vue'
import { displayDate, money, orderTotal } from './sales.js'

defineProps({ orders: { type: Array, required: true }, empty: String })
defineEmits(['edit'])

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
</script>

<template>
  <div v-if="orders.length" class="table-scroll">
    <table>
      <thead>
        <tr>
          <th scope="col">Order</th>
          <th scope="col">Customer</th>
          <th scope="col">Date</th>
          <th scope="col">Status</th>
          <th scope="col" class="align-right">Total</th>
          <th scope="col"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.id">
          <td><button class="table-link" type="button" @click="$emit('edit', order)">#SO-{{ order.number }}</button></td>
          <td>
            <div class="table-person">
              <span class="avatar" :class="`avatar-${order.customerName.length % 4}`" aria-hidden="true">{{ initials(order.customerName) }}</span>
              {{ order.customerName }}
            </div>
          </td>
          <td class="muted">{{ displayDate(order.date, true) }}</td>
          <td><span class="badge" :class="order.status.toLowerCase()">{{ order.status }}</span></td>
          <td class="align-right amount">{{ money(orderTotal(order)) }}</td>
          <td class="align-right action-cell">
            <button class="icon-button" type="button" :aria-label="`Edit order SO-${order.number}`" @click="$emit('edit', order)">
              <Icon name="right" :size="16" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div v-else class="empty-state">
    <span class="empty-icon"><Icon name="orders" :size="24" /></span>
    <strong>No orders to show</strong>
    <p>{{ empty }}</p>
  </div>
</template>
