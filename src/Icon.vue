<script setup>
defineProps({ name: String, size: { type: Number, default: 20 } })

const paths = {
  logo: 'M3 17l5-5 4 3 8-9 M14 6h6v6 M3 21h18',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  orders: 'M6 7h12l2 14H4L6 7z M9 9V6a3 3 0 0 1 6 0v3',
  products: 'M12 3l9 5v8l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v8 M7.5 5.5l9 5',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.9 M16 3.2a4 4 0 0 1 0 7.6',
  search: 'M21 21l-4.5-4.5 M18.5 11a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
  plus: 'M12 5v14 M5 12h14',
  chevron: 'M6 9l6 6 6-6',
  right: 'M9 18l6-6-6-6',
  left: 'M15 18l-6-6 6-6',
  arrowRight: 'M4 12h15 M13 6l6 6-6 6',
  arrowUp: 'M7 14l8-8 M8 6h7v7',
  arrowDown: 'M7 8l8 8 M8 16h7V9',
  calendar: 'M8 3v4 M16 3v4 M3 10h18 M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4',
  revenue: 'M12 2v20 M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6',
  average: 'M4 19h16 M6 15V9 M12 15V5 M18 15v-4',
  close: 'M6 6l12 12 M18 6L6 18',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  check: 'M5 12l4 4L19 6',
  edit: 'M13 6l5 5 M4 20l4-1 12-12a2 2 0 0 0-3-3L5 16l-1 4z',
  trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M9 3h6l.7 2.3 2 .9 2.2-.9 2.1 3.6-1.5 1.8v2.6l1.5 1.8-2.1 3.6-2.2-.9-2 .9L15 21H9l-.7-2.3-2-.9-2.2.9L2 15.1l1.5-1.8v-2.6L2 8.9l2.1-3.6 2.2.9 2-.9z',
  filter: 'M4 7h16 M7 12h10 M10 17h4',
}
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
