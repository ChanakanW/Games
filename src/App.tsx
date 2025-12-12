import React from "react";
import { ThemeProvider } from "@mui/material/styles";
import { Routes, Route } from "react-router-dom";
import theme from "./locales/th/theme"; 
import Sudoku from "./pages/Sudoku";
import MatchingGames from "./pages/MatchingGames";
import CupsAndBall from "./pages/CupsAndBall";
import MathPuzzle from "./pages/MathPuzzle";

function App() {
  return (
    <ThemeProvider theme={theme}>
      <Routes>
        {/* <Route path="/" element={<CupsAndBall />} /> */}
        <Route path="/MathPuzzle" element={<MathPuzzle />} />
        <Route path="/" element={<MatchingGames />} />
      </Routes>
    </ThemeProvider>
  );
}

export default App;