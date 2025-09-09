import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

type Props = { userName: string };

function MainMenu({ userName }: Props) {
  const navigate = useNavigate();

  return (
    <>
      <header><h1>PokeClash</h1></header>
      <h2>Welcome {userName.toUpperCase()}!</h2>

      <div className="mainMenuContainer">
        <h3>Battle or View Pokemon</h3>
        <button onClick={() => navigate('/view-pokemon')} className="menuButton">View Pokemon</button>
        <button onClick={() => navigate('/Battle')} className="menuButton">Battle</button>
      </div>

      {/* Dancing Pikachu */}
      <motion.img
        src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png"
        alt="Dancing Pikachu"
        style={{
          width: "110px",
          position: "absolute",     // <— not absolute
          left: "8%",
          bottom: "10%",
          zIndex: 1,             // on top of background
          pointerEvents: "none", // never block clicks
          imageRendering: "pixelated",
          filter: "drop-shadow(0 6px 12px rgba(0,0,0,.35))"
        }}
        animate={{
          x: ["30vw", "35vw", "38vw", "40vw", "45vw"],
          y: ["-8vh", "-8vh", "-8vh", "-8vh", "-8vh"],
          rotate: [0, 18, -18, 12, 0],
          scale: [1, 1.15, 1, 1.08, 1],
        }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
    </>
  );
}

export default MainMenu;
