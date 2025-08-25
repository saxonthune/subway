// Import CSS
import './styles.css'

// Import external dependencies
import * as d3 from 'd3'
import $ from 'jquery'
import { Heap } from 'js-heap'

// Import JSON data
import subwayData from './subway.json'
import routingGraph from './routing_graph.json'

// Import transfers data
import { gtfs_transfers } from './transfers.js'

// Make globals available FIRST (before importing other modules)
window.d3 = d3
window.$ = window.jQuery = $
window.Heap = Heap
window.subway = subwayData
window.routingGraph = routingGraph
window.gtfs_transfers = gtfs_transfers

console.log('Globals set:', { d3: !!window.d3, $: !!window.$, subway: !!window.subway })

// Import your JavaScript modules AFTER globals are set
import './virtual_rider.js'
import './map.js'

console.log('Subway app initialized with Vite!')
