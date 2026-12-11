import { Injectable } from '@angular/core';
import { ConfigSection } from '@features/settings/models/config.model';

/**
 * 搜索结果项
 */
export interface SearchResultItem {
  sectionTitle: string;
  content: string;
  lineNumber: number;
  matchText: string;
  contextBefore: string;
  contextAfter: string;
}

/**
 * 搜索结果
 */
export interface SearchResult {
  items: SearchResultItem[];
  totalMatches: number;
  sectionCount: number;
}

/**
 * 配置信息搜索服务
 * 
 * 提供配置内容的搜索功能，支持关键词高亮和搜索结果导航
 */
@Injectable({
  providedIn: 'root'
})
export class ConfigInfoService {

  constructor() { }

  /**
   * 搜索配置内容
   * @param searchTerm 搜索关键词
   * @param sections 配置节数组
   * @param options 搜索选项
   * @returns 搜索结果
   */
  searchConfig(
    searchTerm: string, 
    sections: ConfigSection[], 
    options?: {
      caseSensitive?: boolean;
      useRegex?: boolean;
      maxContextLines?: number;
    }
  ): SearchResult {
    if (!searchTerm || !searchTerm.trim() || !sections || sections.length === 0) {
      return {
        items: [],
        totalMatches: 0,
        sectionCount: 0
      };
    }

    const {
      caseSensitive = false,
      useRegex = false,
      maxContextLines = 2
    } = options || {};

    const searchItems: SearchResultItem[] = [];
    const sectionTitles = new Set<string>();

    // 准备搜索模式
    let searchPattern: RegExp;
    try {
      if (useRegex) {
        searchPattern = new RegExp(searchTerm, caseSensitive ? 'g' : 'gi');
      } else {
        searchPattern = new RegExp(
          this.escapeRegex(searchTerm), 
          caseSensitive ? 'g' : 'gi'
        );
      }
    } catch (error) {
      // 如果正则表达式无效，回退到字面量搜索
      searchPattern = new RegExp(
        this.escapeRegex(searchTerm), 
        caseSensitive ? 'g' : 'gi'
      );
    }

    // 遍历所有配置节
    sections.forEach(section => {
      const lines = section.content.split('\n');
      let hasMatchInSection = false;

      // 遍历每一行
      lines.forEach((line, lineIndex) => {
        const matches = [...line.matchAll(searchPattern)];
        
        if (matches.length > 0) {
          hasMatchInSection = true;
          sectionTitles.add(section.title);

          // 为每个匹配项创建搜索结果
          matches.forEach(match => {
            const context = this.getContext(lines, lineIndex, maxContextLines);
            
            searchItems.push({
              sectionTitle: section.title,
              content: line,
              lineNumber: lineIndex + 1,
              matchText: match[0],
              contextBefore: context.before,
              contextAfter: context.after
            });
          });
        }
      });
    });

    return {
      items: searchItems,
      totalMatches: searchItems.length,
      sectionCount: sectionTitles.size
    };
  }

  /**
   * 获取匹配项的上下文
   * @param lines 所有行
   * @param lineIndex 匹配行索引
   * @param maxContextLines 上下文行数
   * @returns 上下文对象
   */
  private getContext(
    lines: string[], 
    lineIndex: number, 
    maxContextLines: number
  ): { before: string; after: string } {
    const start = Math.max(0, lineIndex - maxContextLines);
    const end = Math.min(lines.length - 1, lineIndex + maxContextLines);
    
    const before = lines.slice(start, lineIndex).join('\n');
    const after = lines.slice(lineIndex + 1, end + 1).join('\n');
    
    return { before, after };
  }

  /**
   * 转义正则表达式特殊字符
   * @param str 要转义的字符串
   * @returns 转义后的字符串
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 高亮搜索关键词
   * @param content 原始内容
   * @param searchTerm 搜索关键词
   * @param highlightClass 高亮CSS类名
   * @returns 高亮后的HTML内容
   */
  highlightSearchTerms(
    content: string, 
    searchTerm: string, 
    highlightClass: string = 'highlight'
  ): string {
    if (!searchTerm || !searchTerm.trim()) {
      return content;
    }

    try {
      const regex = new RegExp(
        `(${this.escapeRegex(searchTerm)})`, 
        'gi'
      );
      return content.replace(regex, `<span class="${highlightClass}">$1</span>`);
    } catch (error) {
      return content;
    }
  }

  /**
   * 获取搜索统计信息
   * @param searchResult 搜索结果
   * @returns 统计信息字符串
   */
  getSearchStats(searchResult: SearchResult): string {
    if (searchResult.totalMatches === 0) {
      return '未找到匹配项';
    }

    const { totalMatches, sectionCount } = searchResult;
    const matchText = totalMatches === 1 ? '个匹配项' : '个匹配项';
    const sectionText = sectionCount === 1 ? '个配置节' : '个配置节';
    
    return `找到 ${totalMatches} ${matchText}，分布在 ${sectionCount} ${sectionText}中`;
  }
}