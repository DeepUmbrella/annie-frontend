import { ArrowDownOutlined, ArrowRightOutlined, BookOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { applications } from '../portal';
import './Home.css';

const Home = () => (
  <div className="home-page">
    <section className="portal-hero" aria-labelledby="welcome">
      <div className="portal-width">
        <h1 id="welcome"><span>零安妮</span>的个人博客</h1>
        <p>我在这里写 AI 开发笔记，<wbr />你也可以和 Annie 聊天。</p>
        <div className="portal-actions">
          <Link to="/blog"><BookOutlined aria-hidden /> 开发笔记</Link>
          <a href="#apps">更多栏目 <ArrowDownOutlined aria-hidden /></a>
        </div>
      </div>
    </section>
    <section className="portal-width portal-apps" id="apps" aria-labelledby="apps-title">
      <h2 id="apps-title">博客栏目</h2>
      <div className="portal-grid">
        {applications.map(({ name, to, art, description, action }) => {
          const external = to.startsWith('https://');
          const content = (
            <>
              <img src={`/portal/${art}.svg`} width="188" height="168" alt="" />
              <h3>{name}</h3>
              <p>{description}</p>
              <span>{action} <ArrowRightOutlined rotate={external ? -45 : 0} aria-hidden /></span>
            </>
          );
          return external
            ? <a key={to} className={art} href={to}>{content}</a>
            : <Link key={to} className={art} to={to}>{content}</Link>;
        })}
      </div>
    </section>
  </div>
);

export default Home;
