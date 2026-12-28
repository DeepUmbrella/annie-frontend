import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';

const Footer = () => {
  const { provider, user } = useSelector((state: RootState) => state.auth);
  return (
    <footer className="portal-footer border-t border-white/10 bg-[#060b1c] text-sm text-[#a4b0cb]">
      <div className="portal-width flex flex-wrap items-center justify-between gap-6 py-8">
        <Link to="/" className="inline-flex items-center gap-2 text-lg font-semibold text-white">
          <img width="28" height="28" src="/portal/linany.svg" alt="" />
          Linany 零安妮
        </Link>
        <div className="flex flex-wrap gap-x-6 gap-y-4 [&_a:hover]:text-white">
          <Link to="/blog">博客</Link>
          <Link to="/games">游戏</Link>
          <Link to="/features">技术专题</Link>
          <Link to="/docs">开发者文档</Link>
          <a href="https://platform.minimaxi.com/subscribe/token-plan?code=H74avrqWBT&source=link" target="_blank" rel="noopener noreferrer">
            MiniMax 推荐 <ArrowRightOutlined aria-hidden rotate={-45} className="text-xs" />
          </a>
          <Link to="/feedback">联系与反馈</Link>
          {provider === 'casdoor' && !user && <Link to="/login?legacy=1">旧博客账号登录</Link>}
        </div>
      </div>
      {/* 备案信息 */}
      <div className="border-t border-white/10 py-6">
        <div className="portal-width flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-annie-muted">
          {/* 版权信息 */}
          <span>© {new Date().getFullYear()} Linany</span>

          {/* ICP 备案号 */}
          <a
            href="https://beian.miit.gov.cn/"
            rel="noopener noreferrer"
            target="_blank"
            className="transition hover:text-white"
          >
            蜀ICP备2026020458号-1
          </a>

          {/* 公安联网备案号 */}
          <a
            href="https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602001782"
            rel="noopener noreferrer"
            target="_blank"
            className="flex items-center gap-1.5 transition hover:text-white"
          >
            <img
              src="/beian-icon.png"
              alt="公安备案图标"
              className="h-4 w-auto"
            />
            <span>川公网安备51015602001782号</span>
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
