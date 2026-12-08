import DefaultTheme from 'vitepress/theme'
import Abcjs from './components/Abcjs.vue'
import AbcPlayer from './components/AbcPlayer.vue'
import ThreeLineTable from './components/ThreeLineTable.vue'
import FunctionPlot from './components/FunctionPlot.vue'
import FunctionPlot3D from './components/FunctionPlot3D.vue'

export default {
  ...DefaultTheme,
  enhanceApp({ app }) {
    app.component('Abcjs', Abcjs)
    app.component('AbcPlayer', AbcPlayer)
    app.component('ThreeLineTable', ThreeLineTable)
    app.component('FunctionPlot', FunctionPlot)
    app.component('FunctionPlot3D', FunctionPlot3D)
  }
}
