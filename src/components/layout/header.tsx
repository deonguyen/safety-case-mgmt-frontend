"use client";

import { UserProfile } from "@/src/app/user/user-profile-client";
import { ProjectModel } from "@/src/types/project-model";
import { useEffect, useState } from "react";
import Image from "next/image";
import wovenLogo from "@/src/assets/images/svg/logo_woven_by_toyota.svg";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import { getProjects } from "@/src/services/project-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { Button } from "@/src/components/ui/button";
import {
  ChevronDown,
  ClipboardList,
  Code,
  FileUp,
  FileText,
  Boxes,
  Home,
  Languages,
  Library,
  Milestone,
  Network,
  Plus,
  Route,
  ShieldCheck,
  TestTube,
  FileSearch,
} from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/src/components/ui/dropdown-menu";

export default function Header() {
  const [projects, setProjects] = useState<ProjectModel[]>([]);
  const { projectId, setUserSettingProjectId } = useUserSettingContext();
  const [selectedProject, setSelectedProject] = useState<string>(
    projectId?.toString() ?? "",
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string>("en");

  useEffect(() => {
    getProjects()
      .then((res) => {
        setProjects(res.projects ?? []);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    setSelectedProject(projectId?.toString() ?? "");
  }, [projectId]);

  const handleProjectChange = (value: string) => {
    if (value) {
      setUserSettingProjectId(Number(value));
    }
  };

  return (
    <div className="flex flex-row flex-1 items-center justify-between w-full bg-background shadow px-1 p-2">
      <div className="flex items-center pl-4 gap-3">
        <Image
          src={wovenLogo}
          alt="Woven by Toyota Logo"
          className="h-6 w-auto"
          priority></Image>
        <h1 className="font-bold text-lg text-muted-foreground uppercase">
          Safety Case Management Tool
        </h1>
      </div>
      <div className="flex items-center gap-2">
        <nav className="flex flex-row gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" >
                Home
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[200px]">
              <DropdownMenuItem asChild>
                <Link
                  href="/"
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <Home className="size-4" /> Home
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost">
                Safety Case Report <ChevronDown className="ml-1 size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[200px]">
              <DropdownMenuItem asChild>
                <Link
                  href="/create-safety-case-report"
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <FileText className="size-4" /> Create Review Report
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/review-safety-case-report"
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <FileSearch className="size-4" /> Review Report
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost">
                Safety Case Release <ChevronDown className="ml-1 size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[200px]">
              <DropdownMenuItem asChild>
                <Link
                  href="/create-safety-case-release"
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <ShieldCheck className="size-4" /> Released Safety Case
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/view-safety-case-release"
                  className="flex items-center gap-2 whitespace-nowrap"
                >
                  <ShieldCheck className="size-4" /> View Safety Case
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 pr-4">
          <span>Project</span>
          <Select value={selectedProject} onValueChange={handleProjectChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select Project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id.toString()}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center">
          <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
            <SelectTrigger>
              {/* <Languages className="mr-1.5 size-4 text-muted-foreground" /> */}
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="ja">日本語</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <UserProfile />
      </div>
    </div>
  );
}
