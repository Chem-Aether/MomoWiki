import DefaultTheme from 'vitepress/theme'
import './math-blocks.css'
import MathDefinition from './components/MathDefinition.vue'
import MathTheorem from './components/MathTheorem.vue'
import MathCorollary from './components/MathCorollary.vue'
import MathProof from './components/MathProof.vue'
import Abcjs from './components/Abcjs.vue'
import AbcPlayer from './components/AbcPlayer.vue'
import ThreeLineTable from './components/ThreeLineTable.vue'
import FunctionPlot from './components/FunctionPlot.vue'
import FunctionPlot3D from './components/FunctionPlot3D.vue'

export default {
  ...DefaultTheme,
  enhanceApp({ app }) {
    app.component('MathDefinition', MathDefinition)
    app.component('MathTheorem', MathTheorem)
    app.component('MathCorollary', MathCorollary)
    app.component('MathProof', MathProof)
    app.component('Abcjs', Abcjs)
    app.component('AbcPlayer', AbcPlayer)
    app.component('ThreeLineTable', ThreeLineTable)
    app.component('FunctionPlot', FunctionPlot)
    app.component('FunctionPlot3D', FunctionPlot3D)
  }
}
