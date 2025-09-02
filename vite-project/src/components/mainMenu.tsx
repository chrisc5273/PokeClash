import { useNavigate } from "react-router-dom";

type Props = {
    userName: string;
};

function mainMenu({ userName }: Props) {
    const navigate = useNavigate();

    return (
        <>

            <header><h1>PokeClash</h1></header>
                 <h2>Welcome {userName}!</h2>
            <div className="mainMenuContainer">
                <button onClick={() => navigate('/view-pokemon')} className="menuButton">View Pokemon</button>
                <button onClick={() => navigate('/Battle')} className="menuButton">Battle</button>
            </div>


        </>
    )
}
export default mainMenu